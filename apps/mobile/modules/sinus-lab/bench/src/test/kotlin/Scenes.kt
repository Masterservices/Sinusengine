import demo.sinusengine.lab.LabScene
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Une scène écrite par scenes.ts, avec les paramètres de 63 instants. */
internal class Data(val number: Int) {
  private fun bytes(kind: String) = ByteBuffer.wrap(File(System.getProperty("scenes"), "$number.$kind").readBytes()).order(ByteOrder.LITTLE_ENDIAN)
  private fun doubles(kind: String) = bytes(kind).asDoubleBuffer().let { b -> DoubleArray(b.remaining()).also { b.get(it) } }
  private fun ints(kind: String) = bytes(kind).asIntBuffer().let { b -> IntArray(b.remaining()).also { b.get(it) } }
  val fields = doubles("fields")
  val parts = doubles("parts")
  val ends = ints("ends")
  val layers = ints("layers")
  val colors = ints("colors")
  val params = doubles("params").let { all -> List(63) { all.copyOfRange(it * all.size / 63, (it + 1) * all.size / 63) } }
  fun scene() = LabScene(fields, parts, ends, layers, colors)

  companion object { const val BOAT = 0; const val PHRASE = 2; const val LONG = 6 }
}
