package demo.sinusengine.lab

import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Debug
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

internal object LabScenes {
  private val all = ConcurrentHashMap<Int, LabScene>()
  private val next = AtomicInteger(1)
  fun get(id: Int): LabScene? = all[id]
  fun add(scene: LabScene): Int = next.getAndIncrement().also { all[it] = scene }
  fun remove(id: Int) {
    all.remove(id)
  }
}

private fun TypedArray.buffer(): ByteBuffer = toDirectBuffer().order(ByteOrder.nativeOrder())
private fun Float64Array.copy() = DoubleArray(length).also { buffer().asDoubleBuffer().get(it) }
private fun Int32Array.copy() = IntArray(length).also { buffer().asIntBuffer().get(it) }

/** Essais d'optimisation, dans la démonstration seulement : voir docs/reports/M7_LONG_TEXT_AUDIT.md. */
class SinusLabModule : Module() {
  private var kept = IntArray(0)
  private var witness: Witness? = null

  private fun views(view: View): Sequence<View> = sequence {
    yield(view)
    if (view is ViewGroup) for (i in 0 until view.childCount) yieldAll(views(view.getChildAt(i)))
  }

  override fun definition() = ModuleDefinition {
    Name("SinusLab")

    OnCreate { witness = appContext.reactContext?.let(::Witness) }

    Function("load") { fields: Float64Array, parts: Float64Array, ends: Int32Array, layers: Int32Array, colors: Int32Array ->
      LabScenes.add(LabScene(fields.copy(), parts.copy(), ends.copy(), layers.copy(), colors.copy()))
    }
    Function("release") { id: Int -> LabScenes.remove(id) }

    /** Coordonnées que les variantes dessinent, dans l'ordre de l'ancienne méthode. */
    Function("coordinates") { id: Int, params: Float64Array, out: Float64Array ->
      val scene = requireNotNull(LabScenes.get(id)) { "scène $id inconnue" }
      val values = params.copy()
      require(out.length == scene.pointCount * 2) { "place insuffisante" }
      val to = out.buffer().asDoubleBuffer()
      scene.deform(values)
      for (group in scene.pieces) scene.draw(group, values) { x, y, _, _ -> to.put(x).put(y) }
      Unit
    }

    /**
     * Pixels du dessin affiché sous ce nom. `kind` : la vue attendue, SvgView, SinusDrawingView ou LabView.
     * `keep` : retenir cette image ; sinon la comparer à l'image retenue. Rend : différents, total, dessinés.
     */
    AsyncFunction("pixels") { label: String, kind: String, keep: Boolean ->
      val root = requireNotNull(appContext.currentActivity) { "application en arrière-plan" }.window.decorView
      val view = requireNotNull(views(root).firstOrNull { it.contentDescription == label }) { "dessin introuvable" }
      val inner = requireNotNull(views(view).firstOrNull { it.javaClass.simpleName == kind }) { "l'image attendue n'est pas encore affichée" }
      require(inner !is LabView || inner.settled) { "l'image demandée n'est pas encore prête" }
      val image = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
      view.draw(Canvas(image))
      val now = IntArray(view.width * view.height)
      image.getPixels(now, 0, view.width, 0, 0, view.width, view.height)
      image.recycle()
      val wrong = if (keep) 0 else if (kept.size != now.size) now.size else now.indices.count { now[it] != kept[it] }
      if (keep) kept = now
      val background = now[now.size - 1]
      listOf(wrong, now.size, now.count { it != background })
    }.runOnQueue(Queues.MAIN)

    Function("startTimes") { LabTimes.start() }
    /** Vide les relevés ; `keep` : continuer la mesure. */
    Function("takeTimes") { keep: Boolean -> LabTimes.take(keep) }

    /** Objets Java créés, et octets. Compter ralentit : à ne pas faire pendant une mesure de vitesse. */
    @Suppress("DEPRECATION")
    Function("countAllocations") { on: Boolean ->
      if (on) {
        Debug.resetAllCounts()
        Debug.startAllocCounting()
        listOf(0.0, 0.0)
      } else listOf(Debug.getGlobalAllocCount().toDouble(), Debug.getGlobalAllocSize().toDouble()).also { Debug.stopAllocCounting() }
    }
    /** Nettoyage Java, sans attendre les finaliseurs. */
    Function("clean") { Runtime.getRuntime().gc() }

    Function("watch") { name: String -> witness?.start(name) }
    Function("beat") { witness?.beating() }
    Function("unwatch") { why: String -> witness?.stop(why) }
    Function("note") { text: String -> witness?.note(text) }
    Function("witness") { witness?.read() ?: "" }
    Function("exits") { witness?.exits() ?: emptyList<String>() }
    OnActivityEntersBackground { witness?.note("application en arrière-plan") }
    OnActivityEntersForeground { witness?.note("application au premier plan") }

    View(LabView::class) {
      Events("onFailure")
      Prop("source") { view: LabView, id: Int -> view.source = id }
      Prop("params") { view: LabView, params: DoubleArray -> view.params = params }
      Prop("level") { view: LabView, level: Int -> view.level = level }
      OnViewDidUpdateProps { view: LabView -> view.update() }
    }
  }
}
