package demo.sinusengine.lab

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.os.Debug
import android.os.SystemClock
import android.provider.MediaStore
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.typedarray.Float64Array
import expo.modules.kotlin.typedarray.Int32Array
import expo.modules.kotlin.typedarray.TypedArray
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private fun TypedArray.buffer(): ByteBuffer = toDirectBuffer().order(ByteOrder.nativeOrder())
private fun Float64Array.copy() = DoubleArray(length).also { buffer().asDoubleBuffer().get(it) }
private fun Int32Array.copy() = IntArray(length).also { buffer().asIntBuffer().get(it) }

/** Essais d'optimisation, dans la démonstration seulement : voir docs/reports/M7_LONG_TEXT_AUDIT.md. */
class SinusLabModule : Module() {
  private var kept = IntArray(0)
  private var witness: Witness? = null
  private var backup: Backup? = null
  private var saved = ""
  private var journal: Journal? = null

  private fun views(view: View): Sequence<View> = sequence {
    yield(view)
    if (view is ViewGroup) for (i in 0 until view.childCount) yieldAll(views(view.getChildAt(i)))
  }

  private fun root(): View = requireNotNull(appContext.currentActivity) { "application en arrière-plan" }.window.decorView

  /** Retire puis remet le composant, souvent dans la même tâche, pendant que l'animation continue. */
  private fun churn(label: String, left: Int, token: Work.Token, promise: Promise) {
    val view = views(root()).firstOrNull { it.contentDescription == label }?.let { views(it).firstOrNull { v -> v is LabView } } as LabView?
    val parent = view?.parent as? ViewGroup
    if (left == 0 || parent == null || token.stopped) {
      Work.end(token)
      return promise.resolve(left)
    }
    val place = parent.indexOfChild(view)
    val again = { parent.addView(view, place) }
    parent.removeView(view)
    if (left % 3 == 0) parent.postDelayed(again, 4L + left % 23) else again()
    parent.postDelayed({ churn(label, left - 1, token, promise) }, 30L + left % 37)
  }

  private fun context(): Context = requireNotNull(appContext.reactContext) { "application fermée" }
  private fun files(): File = context().filesDir

  private fun export(): String {
    check(Build.VERSION.SDK_INT >= 29) { "demande Android 10 ou plus" }
    val data = ByteArrayOutputStream()
    val count = backup!!.zip(data)
    val name = "sinus-resultats-${SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(Date())}.zip"
    val resolver = context().contentResolver
    val place = requireNotNull(resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, ContentValues().apply {
      put(MediaStore.Downloads.DISPLAY_NAME, name)
      put(MediaStore.Downloads.MIME_TYPE, "application/zip")
    })) { "Téléchargements inaccessible" }
    requireNotNull(resolver.openOutputStream(place)).use { it.write(data.toByteArray()) }
    val sum = Backup.sha256(data.toByteArray())
    check(Backup.sha256(requireNotNull(resolver.openInputStream(place)).use { it.readBytes() }) == sum) { "copie différente de l'original" }
    return "Téléchargements/$name, $count fichiers, ${data.size()} octets, empreinte $sum"
  }

  override fun definition() = ModuleDefinition {
    Name("SinusLab")

    OnCreate {
      appContext.reactContext?.let { context ->
        witness = Witness(context)
        // Avant toute page : aucune ne peut encore écrire.
        backup = Backup(context.filesDir)
        saved = try {
          backup!!.run().let { if (it.isEmpty()) "" else "copiés avant ouverture : ${it.joinToString(", ")}" }
        } catch (e: Exception) {
          "sauvegarde impossible : $e"
        }
      }
    }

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
    AsyncFunction("churn") { label: String, rounds: Int, promise: Promise -> churn(label, rounds, Work.begin(), promise) }.runOnQueue(Queues.MAIN)
    /** Générations créées, encore vivantes, et utilisations d'un même dessin par deux fils. */
    Function("lifecycle") { listOf(Generation.created, Generation.alive.get(), LabPainter.violations.get()) }

    /** Voir ParallelBench.kt. Hors du fil d'affichage et du fil JavaScript. */
    AsyncFunction("parallel") { id: Int, params: DoubleArray, series: Int, repeats: Int, promise: Promise ->
      val scene = requireNotNull(LabScenes.get(id)) { "scène $id inconnue" }
      val images = params.toList().chunked(scene.paramCount).map { it.toDoubleArray() }
      Work.start({ token -> ParallelBench.text(ParallelBench.run(scene, images, series, repeats, token), series) }) { result ->
        result.fold({ promise.resolve(it) }, { promise.reject("ERR_MESURE", it.message ?: it.javaClass.simpleName, it) })
      }
    }
    /** Arrête les mesures hors du fil JavaScript, et attend qu'elles soient vraiment finies. */
    AsyncFunction("stopWork") { promise: Promise -> Work.stop { promise.resolve(null) } }
    Function("workLeft") { Work.left }

    /** Crée le journal de cette ouverture, puis rend tous les journaux : voir Journal.kt. */
    Function("openJournal") {
      val current = journal ?: Journal(File(files(), "journal")).also { journal = it }
      current.read().map { s -> mapOf("name" to s.name, "size" to s.size.toDouble(), "damaged" to s.damaged, "rows" to s.rows.map { "${it.kind}${it.text}" }, "about" to if (s.damaged > 0) Backup.describe(File(files(), "journal/${s.name}")) else "") }
    }
    Function("write") { kind: String, text: String -> requireNotNull(journal) { "journal fermé" }.add(kind[0], text) }

    /** Journaux des versions précédentes : lus, jamais écrits. Nom, contenu, description. */
    Function("oldJournals") {
      backup!!.originals().filter { it.name.startsWith("audit") }.map { listOf(it.name, it.readText(), Backup.describe(it)) }
    }
    /** État des sauvegardes, et de quoi comprendre une fermeture. */
    Function("opening") {
      val info = context().packageManager.getPackageInfo(context().packageName, 0)
      val date = { time: Long -> SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(Date(time)) }
      val wrong = backup!!.wrong()
      @Suppress("DEPRECATION")
      listOf(
        "version ${info.versionName} (${info.versionCode}), installée le ${date(info.lastUpdateTime)}",
        "${date(System.currentTimeMillis())}, téléphone démarré le ${date(System.currentTimeMillis() - SystemClock.elapsedRealtime())}",
        "sauvegardes : ${backup!!.count()}, ${if (wrong.isEmpty()) "toutes conformes à leur empreinte" else "abîmées : ${wrong.joinToString(", ")}"}",
        saved
      ).filter { it.isNotEmpty() }
    }
    /** Copie tous les résultats dans le dossier Téléchargements du téléphone. Rien n'est envoyé. */
    AsyncFunction("export") { export() }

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
