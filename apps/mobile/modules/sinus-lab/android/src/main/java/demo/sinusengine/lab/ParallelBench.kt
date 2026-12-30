package demo.sinusengine.lab

import android.graphics.Path
import java.io.File
import java.util.Random
import kotlin.math.abs

/**
 * Construction du tracé seule : 1, 2 et 4 fils, avec des objets Path natifs voisins ou écartés. Donne chaque durée, sans
 * interprétation. À lancer hors du fil d'affichage.
 */
internal object ParallelBench {
  class Setting(val spacing: Int, val threads: Int) {
    val times = ArrayList<Long>()
    var gaps = emptyList<Long>()
    var starts = emptyList<Long>()
  }

  val spacings = listOf(0, 1, 4)
  val threads = listOf(1, 2, 4)

  /** Adresse de l'objet natif, ou 0 si Android la cache. */
  private fun address(path: Path): Long = try {
    Path::class.java.getDeclaredField("mNativePath").apply { isAccessible = true }.getLong(path)
  } catch (e: Exception) {
    0
  }

  /** `token` : lu avant chaque construction et entre ses morceaux. Chaque série reconstruit les objets, donc change leurs adresses. Ordre des réglages mélangé, toujours de la même façon. */
  fun run(scene: LabScene, params: List<DoubleArray>, series: Int, repeats: Int, token: Work.Token = Work.Token()): List<Setting> {
    val settings = spacings.flatMap { s -> threads.map { Setting(s, it) } }
    val random = Random(1)
    for (serie in 0 until series) {
      token.check()
      val painters = settings.associateWith { LabPainter(scene, 984, 554, 3f, true, it.threads - 1, it.spacing) { token.stopped } }
      for ((setting, painter) in painters) {
        val at = painter.pathsInUse.map(::address)
        setting.starts += at
        setting.gaps += at.zipWithNext { a, b -> abs(b - a) }
      }
      for (round in -5 until repeats) {
        for (setting in settings.shuffled(random)) {
          token.check()
          val painter = painters.getValue(setting)
          painter.prepare(params[(round + 5) % params.size])
          if (round >= 0) setting.times.add(painter.spent[1] / 1000)
        }
      }
    }
    return settings
  }

  private fun ms(us: Long) = "%.1f".format(java.util.Locale.ROOT, us / 1000.0).replace('.', ',')

  /** Une ligne par réglage, puis toutes les durées en microsecondes. */
  fun text(settings: List<Setting>, series: Int): List<String> {
    val line = try {
      File("/sys/devices/system/cpu/cpu0/cache/index0/coherency_line_size").readText().trim() + " octets"
    } catch (e: Exception) {
      "non lisible"
    }
    val head = "Parallélisme : ${Runtime.getRuntime().availableProcessors()} cœurs, ligne de cache $line, $series séries de ${settings[0].times.size / series} constructions"
    val rows = settings.map { s ->
      val each = s.times.chunked(s.times.size / series).map { it.sorted()[it.size / 2] }.sorted()
      val gaps = s.gaps.filter { it > 0 }.sorted()
      val objects = if (gaps.isEmpty()) "adresses cachées par Android" else {
        val same = s.starts.chunked(s.starts.size / series).sumOf { at -> at.zipWithNext().count { (a, b) -> a / 64 == b / 64 } }
        "écart entre objets natifs ${gaps.first()} octets au moins, ${gaps[gaps.size / 2]} en médiane ; $same paires sur ${s.gaps.size} dans la même tranche de 64 octets ; place dans cette tranche ${s.starts.map { it % 64 }.distinct().sorted().joinToString("/")}"
      }
      "Parallélisme, ${s.spacing} objet(s) d'écart, ${s.threads} fil(s) : tracé ${ms(each[each.size / 2])} ms (séries de ${ms(each.first())} à ${ms(each.last())}, une construction de ${ms(s.times.min())} à ${ms(s.times.max())}) ; $objects"
    }
    val raw = settings.map { s -> "Brut, écart ${s.spacing}, fils ${s.threads}, µs : " + s.times.chunked(s.times.size / series).joinToString(" | ") { it.joinToString(" ") } }
    return listOf(head) + rows + raw
  }
}
