import demo.sinusengine.lab.LabScenes
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Chaque variante du vrai LabView contre la référence, sur les sept scènes. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], manifest = Config.NONE)
class PixelsTest {
  @Test fun `aucun pixel different`() {
    val stage = Stage()
    for (number in Data.BOAT..Data.LONG) {
      val data = Data(number)
      val id = LabScenes.add(data.scene())
      val reference = Reference(data, stage.width, stage.height, stage.density)
      val times = listOf(0, 1, 2, 20, 45)
      val wanted = times.map { reference.pixels(data.params[it]) }
      val wrong = listOf(1 to false, 1 to true, 2 to false, 2 to true, 3 to false).map { (level, late) ->
        val view = stage.view(id, data.params[0], level).apply { this.late = late }
        times.indices.sumOf { i -> stage.turn(view, data.params[times[i]]); different(stage.settle(view), wanted[i]) }.also { stage.remove(view) }
      }
      println("PIXELS scène $number : $wrong sur ${times.size * stage.width * stage.height}")
      assertEquals(List(5) { 0 }, wrong)
    }
  }
}
