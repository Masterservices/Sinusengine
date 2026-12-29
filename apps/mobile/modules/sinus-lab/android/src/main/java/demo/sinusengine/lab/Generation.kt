package demo.sinusengine.lab

import android.graphics.Bitmap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/** Une image demandée. Rien n'y change après sa création. */
internal class Asked(val source: Int, val params: DoubleArray, val width: Int, val height: Int, val time: Long, val number: Long)

/** Une image peinte, et la demande à laquelle elle répond. */
internal class Image(val bitmap: Bitmap) {
  var asked: Asked? = null
}

/**
 * Optimisation 3, d'une pose du composant à son retrait. Une génération possède son fil, son dessin et ses images, et ne
 * reçoit rien d'une autre : un ancien fil ne connaît pas les ressources de la suivante, il ne peut donc pas y écrire.
 * Une génération fermée ne rouvre jamais ; remettre le composant en crée une nouvelle.
 */
internal class Generation(private val density: Float, private val onReady: () -> Unit, private val onFailure: (Throwable) -> Unit) {
  val id = next.incrementAndGet()
  private val worker = Executors.newSingleThreadExecutor { Thread(it, "sinus-generation-$id").apply { isDaemon = true } }

  // Protégés par lock.
  private val lock = Any()
  private var wanted: Asked? = null
  private var working = false
  private var ready: Image? = null
  private var front: Image? = null
  /** Peut encore servir au fil de rendu d'Android. */
  private var previous: Image? = null
  @Volatile private var closed = false

  // Au seul fil de cette génération.
  private var painter: LabPainter? = null
  private var loaded = 0
  private var images = emptyList<Image>()

  init {
    alive.incrementAndGet()
  }

  /** Seule la dernière demande compte : le retard ne s'accumule pas. Sans effet après [close]. */
  fun ask(asked: Asked): Unit = synchronized(lock) {
    if (closed) return
    if (wanted != null) LabCounts.replaced.incrementAndGet()
    wanted = asked
    if (working) return
    working = true
    worker.execute { work() }
  }

  /** Image à montrer, ou null si aucune n'est prête. Elle n'est plus jamais réécrite tant qu'elle est devant ou juste derrière. */
  fun take(): Image? = synchronized(lock) {
    if (closed) return null
    ready?.let {
      previous = front
      front = it
      ready = null
    }
    front
  }

  /** Rend la main tout de suite. L'image en cours est abandonnée au morceau suivant et n'est jamais montrée. */
  fun close() = synchronized(lock) {
    if (closed) return
    closed = true
    if (wanted != null) LabCounts.cancelled.incrementAndGet()
    wanted = null
    ready = null
    // Le fil de travail compte pour vivant jusqu'à sa vraie fin.
    worker.execute {
      painter = null
      images = emptyList()
      alive.decrementAndGet()
    }
    worker.shutdown()
  }

  private fun work() {
    while (true) {
      val asked = synchronized(lock) {
        val it = wanted
        wanted = null
        if (it == null || closed) {
          working = false
          return
        }
        it
      }
      try {
        render(asked)
      } catch (e: Cancelled) {
        LabCounts.cancelled.incrementAndGet()
      } catch (e: Throwable) {
        // Manque de mémoire compris : la page reprend alors l'ancienne méthode.
        if (!closed) onFailure(e)
      }
    }
  }

  private fun render(asked: Asked) {
    val start = System.nanoTime()
    var current = painter
    if (current == null || loaded != asked.source || current.width != asked.width || current.height != asked.height) {
      val scene = requireNotNull(LabScenes.get(asked.source)) { "scène ${asked.source} inconnue" }
      if (current == null || current.width != asked.width || current.height != asked.height) {
        images = List(4) { Image(Bitmap.createBitmap(asked.width, asked.height, Bitmap.Config.ARGB_8888)) }
      }
      current = LabPainter(scene, asked.width, asked.height, density, true) { closed }
      painter = current
      loaded = asked.source
    }
    val image = synchronized(lock) { images.first { it !== ready && it !== front && it !== previous } }
    current.paint(asked.params, image.bitmap)
    synchronized(lock) {
      if (closed) throw Cancelled()
      if (ready != null) LabCounts.skipped.incrementAndGet()
      image.asked = asked
      ready = image
    }
    LabTimes.painted(current.spent, System.nanoTime() - start)
    onReady()
  }

  companion object {
    private val next = AtomicInteger(0)
    val created: Int get() = next.get()
    /** Générations dont le fil n'est pas encore terminé. */
    val alive = AtomicInteger(0)
  }
}
