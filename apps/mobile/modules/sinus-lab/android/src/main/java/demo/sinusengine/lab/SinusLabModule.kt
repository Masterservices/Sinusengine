package demo.sinusengine.lab

import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.os.Debug
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.typedarray.Float64Array
import expo.modules.kotlin.typedarray.Int32Array
import expo.modules.kotlin.typedarray.TypedArray
import java.nio.ByteBuffer
import java.nio.ByteOrder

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

  private fun root(): View = requireNotNull(appContext.currentActivity) { "application en arrière-plan" }.window.decorView

  /** Retire puis remet le composant, souvent dans la même tâche, pendant que l'animation continue. */
  private fun churn(label: String, left: Int, promise: Promise) {
    val view = views(root()).firstOrNull { it.contentDescription == label }?.let { views(it).firstOrNull { v -> v is LabView } } as LabView?
    val parent = view?.parent as? ViewGroup
    if (left == 0 || parent == null) return promise.resolve(left)
    val place = parent.indexOfChild(view)
    val again = { parent.addView(view, place) }
    parent.removeView(view)
    if (left % 3 == 0) parent.postDelayed(again, 4L + left % 23) else again()
    parent.postDelayed({ churn(label, left - 1, promise) }, 30L + left % 37)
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
      val moved = DoubleArray(scene.movedSize)
      scene.deform(values, moved)
      for (group in scene.pieces) scene.draw(group, values, moved) { x, y, _, _ -> to.put(x).put(y) }
      Unit
    }

    /**
     * Pixels du dessin affiché sous ce nom. `kind` : la vue attendue, SvgView, SinusDrawingView ou LabView.
     * `keep` : retenir cette image ; sinon la comparer à l'image retenue. Rend : différents, total, dessinés.
     */
    AsyncFunction("pixels") { label: String, kind: String, keep: Boolean ->
      val view = requireNotNull(views(root()).firstOrNull { it.contentDescription == label }) { "dessin introuvable" }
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

    /** Reçues par les variantes, remplacées avant calcul, remplacées après calcul, annulées ; depuis le dernier appel. */
    Function("takeCounts") { LabCounts.take() }

    /** Même horloge que tous les instants d'affichage, en ms. */
    Function("clock") { System.nanoTime() / 1e6 }
    AsyncFunction("followScreen") { on: Boolean -> if (on) Presented.start(root()) else Presented.stop() }.runOnQueue(Queues.MAIN)
    Function("takeScreen") { all: Boolean -> Presented.take(all) }

    /** Vrai sur un téléphone simulé : l'optimisation 3 n'est pas autorisée sur un vrai téléphone. */
    Constant("simulated") { Build.HARDWARE in listOf("ranchu", "goldfish") }
    AsyncFunction("churn") { label: String, rounds: Int, promise: Promise -> churn(label, rounds, promise) }.runOnQueue(Queues.MAIN)
    /** Générations créées, encore vivantes, et utilisations d'un même dessin par deux fils. */
    Function("lifecycle") { listOf(Generation.created, Generation.alive.get(), LabPainter.violations.get()) }

    /** Voir ParallelBench.kt. Hors du fil d'affichage et du fil JavaScript. */
    AsyncFunction("parallel") { id: Int, params: DoubleArray, series: Int, repeats: Int ->
      val scene = requireNotNull(LabScenes.get(id)) { "scène $id inconnue" }
      val images = params.toList().chunked(scene.paramCount).map { it.toDoubleArray() }
      ParallelBench.text(ParallelBench.run(scene, images, series, repeats), series)
    }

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
    Function("oldWitness") { witness?.readOld() ?: "" }
    Function("exits") { witness?.exits() ?: emptyList<String>() }
    OnActivityEntersBackground { witness?.note("application en arrière-plan") }
    OnActivityEntersForeground { witness?.note("application au premier plan") }

    View(LabView::class) {
      Events("onFailure")
      Prop("source") { view: LabView, id: Int -> view.source = id }
      Prop("params") { view: LabView, params: DoubleArray -> view.params = params }
      Prop("level") { view: LabView, level: Int -> view.level = level }
      Prop("late") { view: LabView, late: Boolean -> view.late = late }
      OnViewDidUpdateProps { view: LabView -> view.update() }
      OnViewDestroys { view: LabView -> view.destroy() }
    }
  }
}
