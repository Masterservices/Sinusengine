package demo.sinusengine.lab

import android.os.Build
import android.view.SurfaceControl
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import java.util.concurrent.Executors

/**
 * Suit chaque image jusqu'à l'écran, de la même façon pour la référence et les variantes, sans modifier la référence.
 *
 * `sent`, Android 10 et plus : l'application a envoyé l'image au système d'affichage. `taken`, Android 13 et plus : le système
 * l'a prise, pour la montrer au rafraîchissement suivant. Avant Android 13, rien ne le dit à une application.
 */
internal object Presented : ViewTreeObserver.OnDrawListener {
  private class Frame {
    var drawn = 0L
    var source = 0
    var image: DoubleArray? = null
    @Volatile var sent = 0L
    @Volatile var taken = 0L
  }

  private val executor by lazy { Executors.newSingleThreadExecutor { Thread(it, "sinus-presented").apply { isDaemon = true } } }
  private val frames = ArrayList<Frame>()
  private var root: View? = null
  private var reference: View? = null
  private var current: Frame? = null
  private var next = Frame()

  /** Sur le fil d'affichage. */
  fun start(view: View) {
    stop()
    synchronized(frames) {
      frames.clear()
      last = null
    }
    root = view
    next = Frame()
    register(next)
    view.viewTreeObserver.addOnDrawListener(this)
  }

  fun stop() {
    root?.viewTreeObserver?.takeIf { it.isAlive }?.removeOnDrawListener(this)
    root = null
    reference = null
    current = null
  }

  private fun register(frame: Frame) {
    if (Build.VERSION.SDK_INT >= 29) root?.viewTreeObserver?.registerFrameCommitCallback { frame.sent = System.nanoTime() }
  }

  private fun find(view: View): View? {
    if (view.javaClass.simpleName == "SinusDrawingView") return view
    if (view is ViewGroup) for (i in 0 until view.childCount) find(view.getChildAt(i))?.let { return it }
    return null
  }

  /** Juste avant chaque dessin de la fenêtre. */
  override fun onDraw() {
    val view = root ?: return
    val frame = next
    next = Frame()
    frame.drawn = System.nanoTime()
    current = frame
    synchronized(frames) { frames.add(frame) }
    if (Build.VERSION.SDK_INT >= 33) {
      val transaction = SurfaceControl.Transaction()
      transaction.addTransactionCommittedListener(executor) { frame.taken = System.nanoTime() }
      view.rootSurfaceControl?.applyTransactionOnDraw(transaction)
    }
    // Android ne prend ce rappel en compte qu'au dessin suivant.
    register(next)
    // La référence ne dit rien : ses réglages publics sont lus. Son image est prête avant le dessin de la fenêtre.
    val seen = reference?.takeIf { it.isAttachedToWindow } ?: find(view).also { reference = it } ?: return
    val type = seen.javaClass
    drawing(type.getMethod("getSource").invoke(seen) as Int, type.getMethod("getParams").invoke(seen) as DoubleArray)
  }

  /** Le composant montre cette image dans le dessin en cours. */
  fun drawing(source: Int, image: DoubleArray) {
    current?.let {
      it.source = source
      it.image = image
    }
  }

  private var last: DoubleArray? = null

  /** `all` : aussi les dessins dont l'envoi n'est pas encore connu ; sinon ils attendent l'appel suivant.
   * Par dessin de la fenêtre : nouvelle image (1) ou non (0), scène, puis les instants du dessin, d'envoi et de prise (0 : inconnu). */
  fun take(all: Boolean): List<List<Double>> = synchronized(frames) {
    val ready = if (all || Build.VERSION.SDK_INT < 29) frames.size else frames.indexOfLast { it.sent > 0 } + 1
    val rows = frames.take(ready).map { f ->
      val fresh = f.image != null && f.image !== last
      if (fresh) last = f.image
      listOf(if (fresh) 1.0 else 0.0, f.source.toDouble(), f.drawn / 1e6, f.sent / 1e6, f.taken / 1e6)
    }
    frames.subList(0, ready).clear()
    rows
  }
}
