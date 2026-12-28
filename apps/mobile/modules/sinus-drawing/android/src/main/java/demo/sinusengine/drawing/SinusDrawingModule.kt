package demo.sinusengine.drawing

import android.graphics.Bitmap
import android.graphics.Canvas
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.functions.Queues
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

/** Expérience, dans la démonstration seulement : voir docs/reports/M7_NATIVE_COMPONENT_REPORT.md. */
class SinusDrawingModule : Module() {
  /** Dernière image retenue par `pixels`. */
  private var kept = IntArray(0)

  private fun views(view: View): Sequence<View> = sequence {
    yield(view)
    if (view is ViewGroup) for (i in 0 until view.childCount) yieldAll(views(view.getChildAt(i)))
  }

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

    /**
     * Pixels du dessin affiché sous ce nom, tels que ce téléphone les calcule. Retient l'image de l'ancienne méthode, ou lui
     * compare celle du composant. Rend le nombre de pixels différents, le nombre total, et le nombre de pixels dessinés.
     */
    AsyncFunction("pixels") { label: String, native: Boolean ->
      val root = requireNotNull(appContext.currentActivity) { "application en arrière-plan" }.window.decorView
      val view = requireNotNull(views(root).firstOrNull { it.contentDescription == label }) { "dessin introuvable" }
      require(views(view).any { it is SinusDrawingView } == native) { "l'image attendue n'est pas encore affichée" }
      val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
      view.draw(Canvas(image))
      val now = IntArray(view.width * view.height)
      image.getPixels(now, 0, view.width, 0, 0, view.width, view.height)
      image.recycle()
      val before = kept
      kept = if (native) IntArray(0) else now
      val background = now[now.size - 1]
      val wrong = if (!native) 0 else if (before.size != now.size) now.size else now.indices.count { now[it] != before[it] }
      listOf(wrong, now.size, now.count { it != background })
    }.runOnQueue(Queues.MAIN)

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
