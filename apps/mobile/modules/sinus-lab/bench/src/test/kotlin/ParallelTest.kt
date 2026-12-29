import android.graphics.Path
import demo.sinusengine.lab.ParallelBench
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.io.RandomAccessFile

/** Mesure sur ordinateur. `-Praw=<fichier.csv>` garde chaque durée. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], manifest = Config.NONE)
class ParallelTest {
  @Test fun `duree du trace selon les fils et l'ecart`() {
    val data = Data(Data.LONG)
    val series = 8
    val settings = ParallelBench.run(data.scene(), data.params, series, 30)
    ParallelBench.text(settings, series).filter { !it.startsWith("Brut") }.forEach { println("MESURE p $it") }
    settings.forEach { assertEquals(series * 30, it.times.size) }
    val rows = settings.flatMap { s -> s.times.mapIndexed { i, t -> "${s.spacing},${s.threads},${i / 30 + 1},${i % 30 + 1},$t" } }
    System.getProperty("raw")?.let { File(it).writeText((listOf("ecart_objets,fils,serie,construction,microsecondes") + rows).joinToString("\n", postfix = "\n")) }
    println("MESURE p objet Path natif : " + sizes())
  }

  /** Linux et glibc : la taille d'un bloc de mémoire est écrite juste avant lui. Lecture seule. */
  private fun sizes(): String {
    val field = Path::class.java.getDeclaredField("mNativePath").apply { isAccessible = true }
    val paths = List(200) { Path() }
    val counts = RandomAccessFile("/proc/self/mem", "r").use { memory ->
      paths.map { memory.seek(field.getLong(it) - 8); java.lang.Long.reverseBytes(memory.readLong()) and 7L.inv() }.groupingBy { it }.eachCount()
    }
    return "blocs de ${counts.entries.joinToString { "${it.key} octets (${it.value} fois)" }}, dont 8 pour l'en-tête ; places dans une tranche de 64 octets ${paths.map { field.getLong(it) % 64 }.distinct().sorted()}"
  }
}
