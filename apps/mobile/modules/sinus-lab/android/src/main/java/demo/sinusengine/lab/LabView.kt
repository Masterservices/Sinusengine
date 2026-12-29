package demo.sinusengine.lab

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/**
 * Essai d'optimisations, à côté de SinusDrawingView. Même image, aux mêmes instants.
 * level 1 : lettres déformées une seule fois. 2 : 1, avec un tracé construit en parallèle. 3 : 2, hors du fil d'affichage.
 * late : aux niveaux 1 et 2, peindre dans onDraw comme la référence, et non dès la réception. Pour comprendre la cadence.
 *
 * Tout ce que contient cette classe n'est utilisé que par le fil d'affichage. Le travail hors écran est dans [Generation].
 */
class LabView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onFailure by EventDispatcher()
  private val density = resources.displayMetrics.density
  private val paint = Paint()

  // Niveaux 1 et 2.
  private var painter: LabPainter? = null
  private var loaded = 0
  private var own: Image? = null
  /** Préparée, pas encore peinte. */
  private var prepared: Asked? = null

  // Niveau 3.
  private var generation: Generation? = null

  /** Dernière image montrée. Gardée pendant un retrait, comme le fait la référence. */
  private var front: Image? = null
  private var failed = false
  private var destroyed = false
  private var number = 0L

  var source = 0
  var params = DoubleArray(0)
  var level = 1
  var late = false

  /** Vrai quand l'image demandée en dernier est celle qui est affichée. */
  val settled: Boolean get() = number > 0 && front?.asked?.number == number

  init {
    setWillNotDraw(false)
  }

  private fun fail(e: Throwable) {
    if (failed || destroyed) return
    failed = true
    onFailure(mapOf("message" to (e.message ?: e.javaClass.simpleName)))
  }

  fun update() {
    if (failed || destroyed || width < 1 || height < 1 || params.isEmpty()) return
    val asked = Asked(source, params, width, height, System.nanoTime(), ++number)
    LabCounts.asked.incrementAndGet()
    if (level < 3) {
      stop()
      return guarded { render(asked) }
    }
    if (!isAttachedToWindow) return
    val current = generation ?: open().also { generation = it }
    current.ask(asked)
  }

  private fun open(): Generation {
    var mine: Generation? = null
    // Un message d'une ancienne génération peut arriver après son retrait : il est ignoré.
    return Generation(density, { postInvalidate() }) { e -> post { if (mine != null && mine === generation) fail(e) } }.also { mine = it }
  }

  private inline fun guarded(action: () -> Unit) {
    try {
      action()
    } catch (e: Throwable) {
      fail(e)
    }
  }

  private fun render(asked: Asked) {
    val start = System.nanoTime()
    var current = painter
    if (current == null || loaded != asked.source || current.width != asked.width || current.height != asked.height) {
      val scene = requireNotNull(LabScenes.get(asked.source)) { "scène ${asked.source} inconnue" }
      current = LabPainter(scene, asked.width, asked.height, density, level > 1 && Helpers.count > 0)
      painter = current
      loaded = asked.source
    }
    current.prepare(asked.params)
    prepared = asked
    if (!late) finish(current, asked, start)
    invalidate()
  }

  private fun finish(current: LabPainter, asked: Asked, start: Long) {
    val image = own?.takeIf { it.bitmap.width == asked.width && it.bitmap.height == asked.height }
      ?: Image(Bitmap.createBitmap(asked.width, asked.height, Bitmap.Config.ARGB_8888)).also { own = it }
    current.draw(image.bitmap)
    image.asked = asked
    prepared = null
    front = image
    LabTimes.painted(current.spent, if (late) current.spent.sum() else System.nanoTime() - start)
    shown = false
  }

  /** L'image devant a déjà été remise à Android. */
  private var shown = true

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    if (!failed) prepared?.let { asked -> guarded { painter?.let { finish(it, asked, 0) } } }
    generation?.take()?.let {
      if (it !== front) shown = false
      front = it
    }
    val image = front ?: return
    val asked = image.asked ?: return
    if (image.bitmap.width != width || image.bitmap.height != height) return
    if (!shown) LabTimes.shown(asked.time)
    shown = true
    Presented.drawing(asked.source, asked.params)
    paint.reset()
    paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.FILTER_BITMAP_FLAG
    canvas.drawBitmap(image.bitmap, 0f, 0f, paint)
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    update()
  }

  private fun stop() {
    generation?.close()
    generation = null
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    stop()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (level > 2) update()
  }

  /** React a détruit le composant : plus rien ne redémarre, même s'il est remis par erreur. */
  fun destroy() {
    destroyed = true
    stop()
    painter = null
    prepared = null
    own = null
    front = null
  }
}
