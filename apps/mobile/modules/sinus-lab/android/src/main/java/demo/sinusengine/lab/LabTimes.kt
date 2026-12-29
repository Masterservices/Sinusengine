package demo.sinusengine.lab

import java.util.concurrent.atomic.AtomicInteger

/** Relevés, en ms : déformation, tracés, dessin, durée totale d'une image, retard entre demande et passage à Android. */
internal object LabTimes {
  private val lists = List(5) { ArrayList<Double>() }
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
    if (on) lists[4].add((System.nanoTime() - asked) / 1e6)
  }
}

/** Ce que deviennent les images demandées à une variante. */
internal object LabCounts {
  /** Reçues par le composant. */
  val asked = AtomicInteger()
  /** Remplacées par une demande plus récente avant tout calcul. */
  val replaced = AtomicInteger()
  /** Calculées, puis remplacées avant d'être montrées. */
  val skipped = AtomicInteger()
  /** Abandonnées par le retrait du composant. */
  val cancelled = AtomicInteger()
  private val all = listOf(asked, replaced, skipped, cancelled)
  fun take(): List<Int> = all.map { it.getAndSet(0) }
}
