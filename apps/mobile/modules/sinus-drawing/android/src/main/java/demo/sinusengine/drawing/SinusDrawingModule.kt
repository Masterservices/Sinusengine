package demo.sinusengine.drawing

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.typedarray.Float64Array
import expo.modules.kotlin.typedarray.Int32Array
import expo.modules.kotlin.typedarray.TypedArray
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/** Scènes reçues, partagées entre le fil JavaScript et le fil d'affichage. */
internal object Drawings {
  private val all = ConcurrentHashMap<Int, Drawing>()
  private val next = AtomicInteger(1)

  fun get(id: Int): Drawing? = all[id]
  fun add(drawing: Drawing): Int = next.getAndIncrement().also { all[it] = drawing }
  fun remove(id: Int) {
    all.remove(id)
  }
}

private fun TypedArray.buffer(): ByteBuffer = toDirectBuffer().order(ByteOrder.nativeOrder())
private fun Float64Array.copy() = DoubleArray(length).also { buffer().asDoubleBuffer().get(it) }
private fun Int32Array.copy() = IntArray(length).also { buffer().asIntBuffer().get(it) }

/** Expérience, dans la démonstration seulement : voir docs/reports/M7_NATIVE_DRAWING_REPORT.md. */
class SinusDrawingModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SinusDrawing")

    /** Envoie une scène, une seule fois. Rend son numéro. */
    Function("load") { fields: Float64Array, parts: Float64Array, ends: Int32Array, layers: Int32Array, colors: Int32Array ->
      Drawings.add(Drawing(fields.copy(), parts.copy(), ends.copy(), layers.copy(), colors.copy()))
    }

    Function("release") { id: Int -> Drawings.remove(id) }

    /** Écrit dans [out] les coordonnées que le composant dessinerait, pour les comparer à l'ancienne méthode. */
    Function("coordinates") { id: Int, params: Float64Array, out: Float64Array ->
      val drawing = requireNotNull(Drawings.get(id)) { "scène $id inconnue" }
      val points = DoubleArray(drawing.pointCount * 2)
      drawing.points(params.copy(), points)
      require(out.length == points.size) { "place insuffisante" }
      out.buffer().asDoubleBuffer().put(points)
      Unit
    }

    Function("startTimes") { DrawTimes.start() }
    Function("stopTimes") { DrawTimes.stop() }

    View(SinusDrawingView::class) {
      Events("onFailure")
      Prop("source") { view: SinusDrawingView, id: Int -> view.source = id }
      Prop("params") { view: SinusDrawingView, params: DoubleArray -> view.params = params }
      OnViewDidUpdateProps { view: SinusDrawingView -> view.update() }
    }
  }
}
