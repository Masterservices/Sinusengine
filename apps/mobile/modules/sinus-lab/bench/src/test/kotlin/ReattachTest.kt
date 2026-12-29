import demo.sinusengine.lab.LabScenes
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Reproduit les deux défauts de la version 52321a2. N'utilise que ce que cette version offrait : voir README.md. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], manifest = Config.NONE)
class ReattachTest {
  private val data = Data(Data.LONG)

  @Test fun `retrait et remise immediats, un seul fil par dessin`() {
    val stage = Stage()
    val view = stage.view(LabScenes.add(data.scene()), data.params[0])
    var most = 0
    var overlaps = 0
    val rounds = Integer.getInteger("rounds", 30)
    for (round in 1..rounds) {
      stage.turn(view, data.params[round % 63])
      await("aucune construction") { painting() > 0 }
      stage.remove(view)
      stage.add(view)
      stage.turn(view, data.params[(round + 1) % 63])
      var worst = 0
      repeat(15) { worst = maxOf(worst, busy()); Thread.sleep(2) }
      most = maxOf(most, worst)
      if (worst > 1) overlaps++
      println("REMISE tour $round : jusqu'à $worst fils dans le même dessin")
    }
    println("REMISE $rounds tours, $overlaps avec plusieurs fils dans le même dessin, jusqu'à $most")
    assertEquals("fils peignant en même temps le même composant", 0, overlaps)
  }

  /** L'ancien fil peut encore finir son morceau : seuls comptent les fils qui partagent les ressources d'une même génération. */
  private fun busy(): Int {
    val threads = Thread.getAllStackTraces().filter { (_, stack) -> stack.any { it.className.endsWith("LabPainter") && it.methodName in listOf("paint", "prepare", "draw") } }.keys
    val own = threads.filter { it.name.startsWith("sinus-generation-") }
    // La nouvelle version donne à chaque fil ses propres ressources : le nom du fil est celui de sa génération.
    return if (own.isEmpty()) threads.size else own.groupBy { it.name }.values.maxOf { it.size }
  }

  @Test fun `deux composants de la meme scene ne se genent pas`() {
    val stage = Stage()
    val id = LabScenes.add(data.scene())
    val reference = Reference(data, stage.width, stage.height, stage.density)
    val views = List(2) { stage.view(id, data.params[it]) }
    var wrong = 0
    val rounds = Integer.getInteger("rounds", 30)
    for (round in 0 until rounds) {
      val asked = views.indices.map { data.params[(round * 7 + it * 31) % 63] }
      views.forEachIndexed { i, v -> stage.turn(v, asked[i]) }
      views.forEachIndexed { i, v -> if (different(stage.settle(v), reference.pixels(asked[i])) > 0) wrong++ }
    }
    println("SCENE PARTAGEE ${rounds * 2} images, $wrong fausses")
    assertEquals("images fausses", 0, wrong)
  }
}
