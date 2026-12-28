package demo.sinusengine.drawing

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/** Cadre de la page Vitesse. */
private const val WIDTH = 800f
private const val HEIGHT = 450f

/** Durées relevées dans le composant, en millisecondes : calcul et arrondi, construction du tracé, dessin. */
internal object DrawTimes {
  private val lists = List(3) { ArrayList<Double>() }
  private var on = false

  @Synchronized fun start() {
    lists.forEach { it.clear() }
    on = true
  }

  @Synchronized fun stop(): List<List<Double>> {
    on = false
    return lists.map { ArrayList(it) }
  }

  @Synchronized fun add(kind: Int, from: Long, to: Long) {
    if (on) lists[kind].add((to - from) / 1e6)
  }
}

/**
 * Dessine comme react-native-svg 15.16 : même échelle, mêmes réglages de trait, dans une image faite par le processeur.
 * Deux différences : aucun texte à relire, et l'image est réutilisée au lieu d'être recréée.
 */
class SinusDrawingView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onFailure by EventDispatcher()
  private val density = resources.displayMetrics.density
  private val paint = Paint()
  private val matrix = Matrix()
  private var drawing: Drawing? = null
  private var loaded = 0
  private var points = DoubleArray(0)
  private var paths = emptyList<Path>()
  private var bitmap: Bitmap? = null
  private var failed = false

  var source = 0
  var params = DoubleArray(0)

  init {
    setWillNotDraw(false)
  }

  /** Une erreur ne doit jamais fermer l'application : la page reprend alors l'ancienne méthode. */
  private inline fun guarded(action: () -> Unit) {
    if (failed) return
    try {
      action()
    } catch (e: Exception) {
      failed = true
      onFailure(mapOf("message" to (e.message ?: e.javaClass.simpleName)))
    }
  }

  /** Après chaque changement reçu de React. */
  fun update() = guarded {
    val next = drawing?.takeIf { loaded == source } ?: requireNotNull(Drawings.get(source)) { "scène $source inconnue" }
    if (next !== drawing) {
      drawing = next
      loaded = source
      points = DoubleArray(next.pointCount * 2)
      paths = next.colors.map { Path() }
    }
    val start = System.nanoTime()
    next.points(params, points)
    val computed = System.nanoTime()
    var contour = 0
    var i = 0
    paths.forEachIndexed { l, path ->
      path.rewind()
      repeat(next.contours(l)) {
        val end = next.ends[contour++] * 2
        if (i < end) {
          path.moveTo(points[i].toFloat() * density, points[i + 1].toFloat() * density)
          i += 2
          while (i < end) {
            path.lineTo(points[i].toFloat() * density, points[i + 1].toFloat() * density)
            i += 2
          }
          path.close()
        }
      }
    }
    DrawTimes.add(0, start, computed)
    DrawTimes.add(1, computed, System.nanoTime())
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    guarded {
      val scene = drawing ?: return
      if (width < 1 || height < 1) return
      val start = System.nanoTime()
      val image = bitmap?.takeIf { it.width == width && it.height == height }
        ?: Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888).also { bitmap = it }
      image.eraseColor(Color.TRANSPARENT)
      val target = Canvas(image)
      fit()
      target.concat(matrix)
      paths.forEachIndexed { l, path ->
        paint.reset()
        paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG
        paint.style = Paint.Style.FILL
        paint.color = scene.colors[l]
        target.drawPath(path, paint)
      }
      paint.reset()
      paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.FILTER_BITMAP_FLAG
      canvas.drawBitmap(image, 0f, 0f, paint)
      DrawTimes.add(2, start, System.nanoTime())
    }
  }

  /** Cadre entier, centré : mêmes opérations que ViewBox.getTransform de react-native-svg. */
  private fun fit() {
    val boxWidth = (WIDTH * density).toDouble()
    val boxHeight = (HEIGHT * density).toDouble()
    val scale = minOf(width / boxWidth, height / boxHeight)
    matrix.reset()
    matrix.postTranslate(((width - boxWidth * scale) / 2).toFloat(), ((height - boxHeight * scale) / 2).toFloat())
    matrix.preScale(scale.toFloat(), scale.toFloat())
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    bitmap = null
  }
}
