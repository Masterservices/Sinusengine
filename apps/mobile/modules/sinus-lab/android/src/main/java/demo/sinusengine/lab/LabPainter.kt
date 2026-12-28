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

/** Fils de l'optimisation 2, partagés par toute l'application. Le fil appelant travaille aussi. */
internal object Helpers {
  val count = (Runtime.getRuntime().availableProcessors() / 2).coerceIn(1, 4) - 1
  private val pool = Executors.newFixedThreadPool(maxOf(count, 1)) { Thread(it, "sinus-lab").apply { isDaemon = true } }
  fun run(task: () -> Unit): Future<*> = pool.submit(task)
}

/**
 * Dessine une image complète. Un seul appel à la fois.
 *
 * Optimisation 2 : les morceaux du tracé sont construits en parallèle, puis réunis dans l'ordre. Le tracé peint contient
 * les mêmes points et les mêmes contours que la référence, et il est peint en une seule fois. Le peindre par lignes serait
 * plus rapide, mais change quelques pixels sur Android 10.
 */
internal class LabPainter(private val scene: LabScene, val width: Int, val height: Int, private val density: Float, parallel: Boolean) {
  private val matrix = Matrix()
  private val paint = Paint()
  private val groups = if (parallel && Helpers.count > 0) scene.pieces else scene.whole
  private val shared = groups.size > scene.whole.size
  /**
   * Chaque lineTo écrit dans son objet Path. Des objets voisins en mémoire, remplis par deux fils, se ralentiraient l'un
   * l'autre : des objets sans usage les écartent.
   */
  private val spacers = ArrayList<Any>()
  private val pieces = groups.map {
    if (shared) repeat(4) { spacers.add(Path()); spacers.add(LongArray(16)) }
    Path()
  }
  private val paths = if (shared) scene.colors.map { Path() } else pieces

  /** Nanosecondes : déformation, tracé, dessin. */
  val spent = LongArray(3)

  init {
    // Mêmes opérations que SinusDrawingView.fit.
    val boxWidth = (800f * density).toDouble()
    val boxHeight = (450f * density).toDouble()
    val scale = minOf(width / boxWidth, height / boxHeight)
    matrix.postTranslate(((width - boxWidth * scale) / 2).toFloat(), ((height - boxHeight * scale) / 2).toFloat())
    matrix.preScale(scale.toFloat(), scale.toFloat())
  }

  private fun fill(path: Path, group: LabScene.Group, params: DoubleArray) {
    path.rewind()
    scene.draw(group, params) { x, y, first, last ->
      val px = x.toFloat() * density
      val py = y.toFloat() * density
      if (first) path.moveTo(px, py) else path.lineTo(px, py)
      if (last) path.close()
    }
  }

  private fun fillTogether(params: DoubleArray) {
    val next = AtomicInteger(0)
    val work = {
      while (true) {
        val i = next.getAndIncrement()
        if (i >= groups.size) break
        fill(pieces[i], groups[i], params)
      }
    }
    val others = List(Helpers.count) { Helpers.run(work) }
    var problem: Throwable? = null
    try {
      work()
    } catch (e: Throwable) {
      problem = e
    }
    // Toujours attendre : les tracés ne doivent plus servir après le retour.
    for (o in others) try { o.get() } catch (e: Throwable) { problem = problem ?: e.cause ?: e }
    problem?.let { throw it }
    paths.forEach { it.rewind() }
    groups.forEachIndexed { i, g -> paths[g.layer].addPath(pieces[i]) }
  }

  fun paint(params: DoubleArray, image: Bitmap) {
    val start = System.nanoTime()
    scene.deform(params)
    val deformed = System.nanoTime()
    if (shared) fillTogether(params) else groups.forEachIndexed { i, g -> fill(pieces[i], g, params) }
    val built = System.nanoTime()
    image.eraseColor(Color.TRANSPARENT)
    val canvas = Canvas(image)
    canvas.concat(matrix)
    val layers = if (shared) scene.colors.indices.toList() else groups.map { it.layer }
    layers.forEachIndexed { i, l ->
      paint.reset()
      paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG
      paint.style = Paint.Style.FILL
      paint.color = scene.colors[l]
      canvas.drawPath(paths[i], paint)
    }
    spent[0] = deformed - start
    spent[1] = built - deformed
    spent[2] = System.nanoTime() - built
  }
}
