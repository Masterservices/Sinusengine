import android.graphics.Bitmap
import android.os.Looper
import demo.sinusengine.lab.Asked
import demo.sinusengine.lab.Generation
import demo.sinusengine.lab.LabCounts
import demo.sinusengine.lab.LabPainter
import demo.sinusengine.lab.LabScenes
import expo.modules.kotlin.viewevent.Sent
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Random
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.locks.LockSupport
import kotlin.concurrent.thread

/** Fermeture, annulation, redémarrage, destruction et générations successives de l'optimisation 3. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], manifest = Config.NONE)
class LifecycleTest {
  private val data = Data(Data.LONG)
  private var id = 0
  private val failures = CopyOnWriteArrayList<Throwable>()

  @Before fun begin() {
    id = LabScenes.add(data.scene())
    LabPainter.violations.set(0)
    LabCounts.take()
    Sent.messages.clear()
  }
  /** Vrai de tous les essais : aucun fil oublié, aucun dessin partagé, aucune erreur. */
  @After fun end() {
    opened.forEach { it.close() } // Un essai raté ne doit pas gêner les suivants.
    stages.forEach { it.clear() }
    await("fil jamais terminé") { Generation.alive.get() == 0 }
    assertEquals("deux fils dans un même dessin", 0, LabPainter.violations.get())
    assertEquals(emptyList<Throwable>(), failures)
  }

  private val stages = ArrayList<Stage>()
  private val opened = ArrayList<Generation>()
  private fun generation(ready: () -> Unit = {}) = Generation(3f, ready) { failures.add(it) }.also(opened::add)
  private fun asked(i: Int, number: Long = i.toLong(), source: Int = id) = Asked(source, data.params[i % 63], 984, 554, System.nanoTime(), number)
  private fun building() = await("aucune construction") { painting() > 0 }

  @Test fun `fermer pendant une construction, rien n'est montre ensuite`() {
    val times = ArrayList<Long>()
    for (round in 0 until 30) {
      val shown = AtomicInteger()
      val g = generation { shown.incrementAndGet() }
      g.ask(asked(round))
      building()
      LockSupport.parkNanos(round * 1_000_000L) // Un moment différent de la construction à chaque tour.
      val start = System.nanoTime()
      g.close()
      val seen = shown.get()
      assertNull(g.take())
      await("fil jamais terminé") { Generation.alive.get() == 0 }
      times.add((System.nanoTime() - start) / 1000)
      assertEquals("image annoncée après la fermeture", seen, shown.get())
      assertNull(g.take())
    }
    times.sort()
    println("FERMETURE ${times.size} fois, fin du fil en ${times[times.size / 2] / 1000.0} ms (médiane), ${times.last() / 1000.0} ms au plus")
  }

  @Test fun `une generation fermee ne redemarre jamais`() {
    val g = generation()
    g.close()
    g.close()
    repeat(5) { g.ask(asked(it)) }
    Thread.sleep(50)
    assertNull(g.take())
    val next = generation()
    next.ask(asked(1))
    await("la suivante ne démarre pas") { next.take() != null }
    next.close()
  }

  @Test fun `seule la derniere demande compte, sans retour en arriere`() {
    val g = generation()
    val order = ArrayList<Long>()
    for (n in 1L..60L) {
      g.ask(asked(n.toInt(), n))
      Thread.sleep(3)
      g.take()?.let { order.add(it.asked!!.number) }
    }
    await("dernière demande jamais montrée") { g.take()?.asked?.number == 60L }
    assertEquals(order.sorted(), order)
    val (_, replaced, skipped, _) = LabCounts.take()
    assertTrue("demandes trop vieilles jamais sautées", replaced > 0)
    println("DEMANDES 60, $replaced remplacées avant calcul, $skipped calculées puis remplacées")
    g.close()
  }

  /** L'image devant et la précédente peuvent être lues par Android : leur contenu ne doit plus changer. */
  @Test fun `une image montree n'est jamais reecrite`() {
    val g = generation()
    // L'image devant et la précédente, avec leur contenu du moment.
    var kept: List<Pair<Bitmap, Int>> = emptyList()
    var changes = 0
    for (n in 1L..80L) {
      g.ask(asked(n.toInt(), n))
      repeat(4) {
        Thread.sleep(8)
        g.take()?.bitmap?.let { if (it !== kept.lastOrNull()?.first) { kept = (kept + (it to pixelsOf(it).contentHashCode())).takeLast(2); changes++ } }
        kept.forEach { (image, sum) -> assertEquals("image réécrite", sum, pixelsOf(image).contentHashCode()) }
      }
    }
    assertTrue(changes > 20)
    g.close()
  }

  @Test fun `une ancienne generation n'ecrit pas dans la suivante`() {
    val reference = Reference(data, 984, 554, 3f)
    var before: Pair<Bitmap, Int>? = null
    for (round in 0 until 20) {
      val old = generation()
      old.ask(asked(round, 1))
      building()
      val next = generation()
      old.ask(asked(round + 3, 2))
      if (round % 2 == 0) old.close()
      next.ask(asked(round + 9, 7))
      await("pas d'image") { next.take() != null }
      val image = next.take()!!.bitmap
      assertEquals(0, different(pixelsOf(image), reference.pixels(data.params[(round + 9) % 63])))
      old.close()
      before?.let { (b, sum) -> assertEquals("image d'une génération terminée réécrite", sum, pixelsOf(b).contentHashCode()) }
      before = image to pixelsOf(image).contentHashCode()
      next.close()
    }
  }

  @Test fun `deux cents retraits et remises, puis une image exacte`() {
    val stage = Stage().also(stages::add)
    val reference = Reference(data, stage.width, stage.height, stage.density)
    val view = stage.view(id, data.params[0])
    val random = Random(1)
    var most = 0
    for (round in 1..200) {
      stage.turn(view, data.params[round % 63])
      LockSupport.parkNanos(random.nextInt(12) * 1_000_000L)
      stage.remove(view)
      if (round % 3 == 0) LockSupport.parkNanos(random.nextInt(12) * 1_000_000L)
      stage.add(view)
      stage.turn(view, data.params[(round * 5) % 63])
      most = maxOf(most, Generation.alive.get())
      if (round % 40 == 0) assertEquals("pixels", 0, different(stage.settle(view), reference.pixels(data.params[(round * 5) % 63])))
    }
    println("GENERATIONS 200, au plus $most fils pas encore terminés")
    assertEquals(emptyList<Any?>(), Sent.messages.toList())
    stage.remove(view)
  }

  @Test fun `l'image reste pendant un retrait, comme la reference`() {
    val stage = Stage().also(stages::add)
    val view = stage.view(id, data.params[4])
    val seen = stage.settle(view)
    stage.remove(view)
    stage.add(view)
    assertEquals(0, different(seen, stage.pixels(view)))
    stage.remove(view)
  }

  @Test fun `detruire pendant une construction, rien ne redemarre`() {
    val stage = Stage().also(stages::add)
    repeat(20) {
      val view = stage.view(id, data.params[it])
      stage.turn(view, data.params[it + 1])
      building()
      view.destroy()
      stage.remove(view)
      stage.add(view)
      stage.turn(view, data.params[it + 2])
      await("fil jamais terminé") { Generation.alive.get() == 0 }
      stage.remove(view)
    }
    assertEquals(emptyList<Any?>(), Sent.messages.toList())
  }

  @Test fun `une erreur est annoncee une fois, et jamais par une ancienne generation`() {
    val stage = Stage().also(stages::add)
    val gone = stage.view(999_999, data.params[0])
    stage.remove(gone)
    await("fil jamais terminé") { Generation.alive.get() == 0 }
    shadowOf(Looper.getMainLooper()).idle()
    assertEquals("message d'un composant retiré", 0, Sent.messages.size)
    stage.add(gone)
    await("erreur jamais annoncée") { shadowOf(Looper.getMainLooper()).idle(); Sent.messages.size > 0 }
    repeat(3) { stage.turn(gone, data.params[it]) }
    Thread.sleep(50)
    shadowOf(Looper.getMainLooper()).idle()
    assertEquals(1, Sent.messages.size)
    stage.remove(gone)
  }

  @Test fun `changer de texte ou de taille pendant une construction`() {
    val stage = Stage().also(stages::add)
    val phrase = Data(Data.PHRASE)
    val other = LabScenes.add(phrase.scene())
    val references = listOf(Reference(data, 984, 554, stage.density), Reference(phrase, 984, 554, stage.density))
    val view = stage.view(id, data.params[0])
    repeat(12) {
      val to = it % 2
      view.source = listOf(id, other)[to]
      val params = listOf(data, phrase)[to].params[it]
      stage.turn(view, params)
      if (it % 3 == 0) {
        view.layout(0, 0, 500, 281)
        view.layout(0, 0, stage.width, stage.height)
      }
      assertEquals(0, different(stage.settle(view), references[to].pixels(params)))
    }
    stage.remove(view)
  }

  /** Demandes, lectures et fermeture depuis trois fils, sans ordre. */
  @Test fun `demandes, lectures et fermeture croisees`() {
    repeat(25) { round ->
      val g = generation()
      val threads = listOf(
        thread { for (n in 1..40) { g.ask(asked(n)); LockSupport.parkNanos(400_000) } },
        thread { repeat(200) { g.take(); LockSupport.parkNanos(80_000) } },
        thread { LockSupport.parkNanos(round * 700_000L); g.close() }
      )
      threads.forEach { it.join() }
      assertNull(g.take())
    }
  }

  @Test fun `deux fils dans le meme dessin sont refuses`() {
    val painter = LabPainter(data.scene(), 984, 554, 3f, false)
    val first = thread { painter.prepare(data.params[0]) }
    building()
    val refused = runCatching { painter.prepare(data.params[1]) }.exceptionOrNull()
    first.join()
    assertNotNull(refused)
    assertEquals(1, LabPainter.violations.getAndSet(0))
  }
}
