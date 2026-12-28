package demo.sinusengine.lab

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/** Relevés, en ms : déformation, tracés, dessin, durée totale d'une image, instant d'affichage, retard entre demande et affichage. */
internal object LabTimes {
  private val lists = List(6) { ArrayList<Double>() }
  private var on = false

  @Synchronized fun start() {
    lists.forEach { it.clear() }
    on = true
  }

  @Synchronized fun take(keep: Boolean): List<List<Double>> = lists.map { list -> ArrayList(list).also { list.clear() } }.also { on = keep }

  @Synchronized fun painted(spent: LongArray, total: Long) {
    if (!on) return
    for (i in 0..2) lists[i].add(spent[i] / 1e6)
    lists[3].add(total / 1e6)
  }

  @Synchronized fun shown(asked: Long) {
    if (!on) return
    val now = System.nanoTime()
    lists[4].add(now / 1e6)
    lists[5].add((now - asked) / 1e6)
  }
}

/**
 * Essai d'optimisations, à côté de SinusDrawingView. Même image, aux mêmes instants.
 * level 1 : lettres déformées une seule fois. 2 : 1, avec les lignes de texte en parallèle. 3 : 2, hors du fil d'affichage.
 */
class LabView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onFailure by EventDispatcher()
  private val density = resources.displayMetrics.density
  private val paint = Paint()

  private class Asked(val source: Int, val params: DoubleArray, val width: Int, val height: Int, val time: Long, val number: Long)
  private class Image(val bitmap: Bitmap) {
    var time = 0L
    var number = 0L
  }

  // Un seul fil à la fois s'en sert : celui d'affichage (1 et 2), ou celui de la vue (3).
  private var painter: LabPainter? = null
  private var loaded = 0
  private var images = emptyList<Image>()

  /** Protégés par [lock]. `previous` peut encore servir au fil de rendu d'Android. */
  private val lock = Any()
  private var ready: Image? = null
  private var front: Image? = null
  private var previous: Image? = null

  private val wanted = AtomicReference<Asked?>(null)
  private val busy = AtomicBoolean(false)
  private var worker = Executors.newSingleThreadExecutor()
  @Volatile private var failed = false
  private var number = 0L

  var source = 0
  var params = DoubleArray(0)
  var level = 1

  /** Vrai quand l'image demandée en dernier est celle qui est affichée. */
  val settled: Boolean get() = synchronized(lock) { number > 0 && front?.number == number }

  init {
    setWillNotDraw(false)
  }

  private fun fail(e: Throwable) {
    if (failed) return
    failed = true
    post { onFailure(mapOf("message" to (e.message ?: e.javaClass.simpleName))) }
  }

  fun update() {
    if (failed || width < 1 || height < 1 || params.isEmpty()) return
    val asked = Asked(source, params, width, height, System.nanoTime(), ++number)
    if (level < 3) return render(asked)
    // Seule la dernière demande compte : le retard ne s'accumule pas.
    wanted.set(asked)
    if (!worker.isShutdown && !busy.getAndSet(true)) worker.execute { work() }
  }

  private fun work() {
    while (true) {
      val asked = wanted.getAndSet(null)
      if (asked != null) {
        if (!failed) render(asked)
        continue
      }
      busy.set(false)
      // Une demande a pu arriver entre la lecture et la ligne précédente.
      if (wanted.get() == null || busy.getAndSet(true)) return
    }
  }

  /** Manque de mémoire compris : la page reprend alors l'ancienne méthode. */
  private fun render(asked: Asked) = try {
    val start = System.nanoTime()
    var current = painter
    if (current == null || loaded != asked.source || current.width != asked.width || current.height != asked.height) {
      val scene = requireNotNull(LabScenes.get(asked.source)) { "scène ${asked.source} inconnue" }
      if (current == null || current.width != asked.width || current.height != asked.height) {
        synchronized(lock) {
          ready = null
          images = List(if (level < 3) 1 else 4) { Image(Bitmap.createBitmap(asked.width, asked.height, Bitmap.Config.ARGB_8888)) }
        }
      }
      current = LabPainter(scene, asked.width, asked.height, density, level > 1)
      painter = current
      loaded = asked.source
    }
    val image = synchronized(lock) { images.first { level < 3 || (it !== ready && it !== front && it !== previous) } }
    current.paint(asked.params, image.bitmap)
    synchronized(lock) {
      image.time = asked.time
      image.number = asked.number
      ready = image
    }
    LabTimes.painted(current.spent, System.nanoTime() - start)
    if (level < 3) invalidate() else postInvalidate()
  } catch (e: Throwable) {
    fail(e)
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    update()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val image = synchronized(lock) {
      ready?.let {
        if (it !== front) previous = front
        front = it
        ready = null
        LabTimes.shown(it.time)
      }
      front
    } ?: return
    if (image.bitmap.width != width || image.bitmap.height != height) return
    paint.reset()
    paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.FILTER_BITMAP_FLAG
    canvas.drawBitmap(image.bitmap, 0f, 0f, paint)
  }

  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    wanted.set(null)
    // Le fil finit son image puis s'arrête ; elle ne sera pas montrée.
    worker.shutdown()
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (worker.isShutdown) {
      worker = Executors.newSingleThreadExecutor()
      busy.set(false)
      update()
    }
  }
}
