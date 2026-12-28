package demo.sinusengine.lab

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.ceil
import kotlin.math.floor

/** Fils de l'optimisation 2, partagés par toute l'application. Le fil appelant travaille aussi. */
internal object Helpers {
  val count = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(1, 4) - 1
  private val pool = Executors.newFixedThreadPool(maxOf(count, 1)) { Thread(it, "sinus-lab").apply { isDaemon = true } }
  fun run(task: () -> Unit): Future<*> = pool.submit(task)
}

/** Dessine une image complète. Un seul appel à la fois. */
internal class LabPainter(private val scene: LabScene, val width: Int, val height: Int, private val density: Float, parallel: Boolean) {
  private val matrix = Matrix()
  private val bands: List<LabScene.Group>
  private val apart: Boolean
  private val paths: List<Path>

  /** Nanosecondes : déformation, tracés, dessin. En parallèle, tracés et dessins sont la somme du travail de tous les fils. */
  val spent = LongArray(3)

  init {
    // Mêmes opérations que SinusDrawingView.fit.
    val boxWidth = (800f * density).toDouble()
    val boxHeight = (450f * density).toDouble()
    val scale = minOf(width / boxWidth, height / boxHeight)
    matrix.postTranslate(((width - boxWidth * scale) / 2).toFloat(), ((height - boxHeight * scale) / 2).toFloat())
    matrix.preScale(scale.toFloat(), scale.toFloat())
    val unit = density * scale
    val shift = (height - boxHeight * scale) / 2
    // Des calques superposés doivent être peints dans l'ordre : ils ne sont pas découpés.
    val lines = if (parallel) split(scene, unit, shift) else null
    bands = lines ?: scene.whole
    apart = lines != null && lines.size > 1
    paths = bands.map { Path() }
  }

  val bandCount get() = bands.size

  private fun fill(path: Path, group: LabScene.Group, params: DoubleArray) {
    path.rewind()
    scene.draw(group, params) { x, y, first, last ->
      val px = x.toFloat() * density
      val py = y.toFloat() * density
      if (first) path.moveTo(px, py) else path.lineTo(px, py)
      if (last) path.close()
    }
  }

  private fun ink(paint: Paint, group: LabScene.Group, canvas: Canvas, path: Path) {
    paint.reset()
    paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG
    paint.style = Paint.Style.FILL
    paint.color = scene.colors[group.layer]
    canvas.drawPath(path, paint)
  }

  fun paint(params: DoubleArray, image: Bitmap) {
    val start = System.nanoTime()
    scene.deform(params)
    val deformed = System.nanoTime()
    spent[0] = deformed - start
    if (!apart) {
      bands.forEachIndexed { i, g -> fill(paths[i], g, params) }
      val built = System.nanoTime()
      spent[1] = built - deformed
      image.eraseColor(Color.TRANSPARENT)
      val canvas = Canvas(image).also { it.concat(matrix) }
      val paint = Paint()
      bands.forEachIndexed { i, g -> ink(paint, g, canvas, paths[i]) }
      spent[2] = System.nanoTime() - built
      return
    }
    image.eraseColor(Color.TRANSPARENT)
    val next = AtomicInteger(0)
    val (building, drawing) = Pair(AtomicLong(0), AtomicLong(0))
    val work = {
      val canvas = Canvas(image).also { it.concat(matrix) }
      val paint = Paint()
      while (true) {
        val i = next.getAndIncrement()
        if (i >= bands.size) break
        val a = System.nanoTime()
        fill(paths[i], bands[i], params)
        val b = System.nanoTime()
        ink(paint, bands[i], canvas, paths[i])
        building.addAndGet(b - a)
        drawing.addAndGet(System.nanoTime() - b)
      }
    }
    val others = List(Helpers.count) { Helpers.run(work) }
    var problem: Throwable? = null
    try {
      work()
    } catch (e: Throwable) {
      problem = e
    }
    // Toujours attendre : l'image et les tracés ne doivent plus servir après le retour.
    for (o in others) try { o.get() } catch (e: Throwable) { problem = problem ?: e.cause ?: e }
    problem?.let { throw it }
    spent[1] = building.get()
    spent[2] = drawing.get()
  }

  companion object {
    /**
     * Lignes de texte dessinables séparément, ou null. Deux lignes qui peuvent toucher la même rangée de pixels restent
     * ensemble : l'anticrénelage d'un tracé commun n'est pas la superposition de deux tracés. Une ligne trop petite aussi :
     * Android choisit une autre façon de peindre les petits tracés.
     */
    fun split(scene: LabScene, unit: Double, shift: Double): List<LabScene.Group>? {
      if (scene.colors.size != 1) return null
      val out = ArrayList<LabScene.Group>()
      for (g in scene.lines) {
        val before = out.lastOrNull()
        val apart = before == null || (ceil(before.bottom * unit + shift) + 1 < floor(g.top * unit + shift) - 1 && large(before, unit) && large(g, unit))
        if (apart) out.add(g)
        else out[out.size - 1] = LabScene.Group(g.layer, before!!.fromPart, g.toPart, before.fromContour, before.firstPoint, before.points + g.points, minOf(before.top, g.top), maxOf(before.bottom, g.bottom), maxOf(before.width, g.width))
      }
      return out
    }

    private fun large(g: LabScene.Group, unit: Double) = g.width * unit > 64 && g.points > maxOf(g.width, g.bottom - g.top) * unit
  }
}
