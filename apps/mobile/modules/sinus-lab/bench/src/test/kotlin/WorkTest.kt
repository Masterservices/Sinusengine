import demo.sinusengine.lab.LabPainter
import demo.sinusengine.lab.ParallelBench
import demo.sinusengine.lab.Work
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Collections
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/** Arrêt réel des mesures faites hors du fil JavaScript. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], manifest = Config.NONE)
class WorkTest {
  private val data = Data(Data.LONG)
  private fun stopped(): Double {
    val start = System.nanoTime()
    val done = CountDownLatch(1)
    Work.stop { done.countDown() }
    assertTrue("jamais arrêté", done.await(20, TimeUnit.SECONDS))
    assertEquals("travail restant", 0, Work.left)
    return (System.nanoTime() - start) / 1e6
  }

  @Test fun `la mesure du parallelisme s'arrete vraiment, a tout moment`() {
    val scene = data.scene()
    val times = ArrayList<Double>()
    for (wait in listOf(0L, 0L, 1L, 5L, 20L, 50L, 100L, 200L, 400L, 800L)) {
      val ends = Collections.synchronizedList(ArrayList<Result<Any>>())
      Work.start({ ParallelBench.run(scene, data.params, 8, 30, it) }) { ends.add(it) }
      Thread.sleep(wait)
      times += stopped()
      assertEquals(1, ends.size)
      assertTrue("${ends[0]}", ends[0].exceptionOrNull()?.message in listOf("mesure arrêtée", "construction annulée"))
      Thread.sleep(60)
      assertEquals("construction après l'arrêt", 0, painting())
    }
    assertEquals(0, LabPainter.violations.get())
    println("MESURE w arrêt réel en ${"%.0f".format(times.sorted()[5])} ms en médiane, ${"%.0f".format(times.max())} ms au plus")
  }

  @Test fun `mesures successives, une seule a la fois, chacune avec son resultat`() {
    val inside = AtomicInteger()
    val most = AtomicInteger()
    val ends = Collections.synchronizedList(ArrayList<String>())
    for (i in 0 until 40) {
      Work.start({ token ->
        most.accumulateAndGet(inside.incrementAndGet(), ::maxOf)
        try {
          repeat(10) { Thread.sleep(1); token.check() }
          "fin $i"
        } finally {
          inside.decrementAndGet()
        }
      }) { r -> ends.add(r.getOrElse { "arrêt $i" }) }
      if (i % 4 != 3) {
        Thread.sleep(i % 5 * 4L)
        stopped()
      }
    }
    stopped()
    assertEquals(1, most.get())
    assertEquals(40, ends.size)
    ends.forEachIndexed { i, e -> assertTrue("$e à la place $i", e.endsWith(" $i")) }
  }

  @Test fun `apres un arret, une mesure complete donne toutes ses durees`() {
    val scene = data.scene()
    Work.start({ ParallelBench.run(scene, data.params, 8, 30, it) }) {}
    Thread.sleep(100)
    stopped()
    val done = CountDownLatch(1)
    var sizes = emptyList<Int>()
    Work.start({ ParallelBench.run(scene, data.params, 1, 5, it) }) { r ->
      sizes = r.getOrThrow().map { it.times.size }
      done.countDown()
    }
    assertTrue(done.await(60, TimeUnit.SECONDS))
    assertEquals(List(9) { 5 }, sizes)
  }
}
