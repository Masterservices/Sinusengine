package demo.sinusengine.lab

import java.util.concurrent.CopyOnWriteArraySet
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/** Travail de mesure arrêté. */
internal class Stopped : RuntimeException("mesure arrêtée", null, false, false)

/**
 * Mesures longues faites hors du fil JavaScript : une seule à la fois, sur leur propre fil. Avant, elles occupaient le fil que
 * se partagent toutes les fonctions asynchrones, et rien ne pouvait les arrêter.
 */
internal object Work {
  class Token {
    private val flag = AtomicBoolean()
    val stopped get() = flag.get()
    fun stop() = flag.set(true)
    fun check() {
      if (stopped) throw Stopped()
    }
  }

  private val executor = Executors.newSingleThreadExecutor { Thread(it, "sinus-mesure").apply { isDaemon = true } }
  private val tokens = CopyOnWriteArraySet<Token>()
  /** Travaux commencés ou en attente. */
  val left get() = tokens.size

  fun begin() = Token().also(tokens::add)
  fun end(token: Token) = tokens.remove(token)

  fun <T> start(task: (Token) -> T, done: (Result<T>) -> Unit) {
    val token = begin()
    executor.execute {
      val result = runCatching {
        token.check()
        task(token)
      }
      end(token)
      done(result)
    }
  }

  /** Demande l'arrêt de tout. `done` est appelé quand le fil de mesure est vraiment libre. */
  fun stop(done: () -> Unit) {
    tokens.forEach { it.stop() }
    executor.execute(done)
  }
}
