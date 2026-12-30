package demo.sinusengine.lab

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.ComponentCallbacks2
import android.content.Context
import android.content.res.Configuration
import android.os.Build
import android.os.Handler
import android.os.Looper
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Note dans un fichier de l'application ce qui peut arrêter un essai : exception, blocage, manque de mémoire, mise en arrière-plan.
 * Rien n'est envoyé.
 */
internal class Witness(private val context: Context) {
  private val file = File(context.filesDir, "temoin.txt")
  private val main = Handler(Looper.getMainLooper())
  @Volatile private var running = false
  @Volatile private var answered = 0L
  /** Dernier signe de vie du fil JavaScript, et ce fil. */
  @Volatile private var beat = 0L
  @Volatile private var script: Thread? = null
  private var previous: Thread.UncaughtExceptionHandler? = null

  @Synchronized fun note(text: String) {
    // Rien n'est effacé : un fichier trop long est rangé, et reste partageable.
    if (file.length() > 60_000) file.renameTo(File(context.filesDir, "temoin-${System.currentTimeMillis()}.txt"))
    file.appendText("${SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(Date())} $text\n")
  }

  private fun stack(thread: Thread) = "${thread.name} (${thread.state}) : " + thread.stackTrace.take(25).joinToString(" < ") { "${it.className.substringAfterLast('.')}.${it.methodName}:${it.lineNumber}" }

  private val callbacks = object : ComponentCallbacks2 {
    override fun onTrimMemory(level: Int) = note("Android demande de libérer de la mémoire, niveau $level")
    override fun onConfigurationChanged(c: Configuration) = note("configuration de l'écran changée")
    @Deprecated("remplacé par onTrimMemory") override fun onLowMemory() = note("téléphone à court de mémoire")
  }

  fun start(name: String) {
    beating()
    if (running) return
    running = true
    note("début : $name")
    context.applicationContext.registerComponentCallbacks(callbacks)
    previous = Thread.getDefaultUncaughtExceptionHandler()
    Thread.setDefaultUncaughtExceptionHandler { thread, e ->
      try {
        note("exception non rattrapée, fil ${thread.name} : ${e.stackTraceToString().take(4000)}")
      } catch (_: Throwable) {
        // Rien ne doit cacher l'exception d'origine.
      }
      previous?.uncaughtException(thread, e)
    }
    answered = System.nanoTime()
    Thread {
      var (stuckMain, stuckScript) = Pair(false, false)
      while (running) {
        main.post { answered = System.nanoTime() }
        Thread.sleep(500)
        val now = System.nanoTime()
        val mainLate = (now - answered) / 1_000_000_000
        val scriptLate = (now - beat) / 1_000_000_000
        if (mainLate >= 3 && !stuckMain) note("fil d'affichage bloqué depuis $mainLate s : ${stack(Looper.getMainLooper().thread)}")
        if (mainLate < 3 && stuckMain) note("fil d'affichage de nouveau libre")
        if (scriptLate >= 15 && !stuckScript) note("fil JavaScript muet depuis $scriptLate s : ${script?.let(::stack)}")
        if (scriptLate < 15 && stuckScript) note("fil JavaScript de nouveau actif")
        stuckMain = mainLate >= 3
        stuckScript = scriptLate >= 15
      }
    }.apply { isDaemon = true; this.name = "sinus-temoin" }.start()
  }

  fun beating() {
    script = Thread.currentThread()
    beat = System.nanoTime()
  }

  fun stop(why: String) {
    if (!running) return
    running = false
    note("fin : $why")
    context.applicationContext.unregisterComponentCallbacks(callbacks)
    Thread.setDefaultUncaughtExceptionHandler(previous)
  }

  fun readOld(): String = context.filesDir.listFiles { f -> f.name.startsWith("temoin-") }.orEmpty().sortedBy { it.name }.joinToString("\n") { it.readText() }
  fun read(): String = if (file.exists()) file.readText() else ""

  /** Dernières fermetures vues par Android (11 et plus), avec la trace quand il l'a gardée. */
  fun exits(): List<String> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return emptyList()
    val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
    return manager.getHistoricalProcessExitReasons(null, 0, 5).map { exit ->
      val trace = if (exit.reason != ApplicationExitInfo.REASON_ANR && exit.reason != ApplicationExitInfo.REASON_CRASH_NATIVE) ""
      else try {
        // Une panne native est en format binaire : seuls ses textes lisibles sont gardés.
        val text = exit.traceInputStream?.use { String(it.readBytes(), Charsets.ISO_8859_1) } ?: ""
        val from = text.indexOf("\"main\"").coerceAtLeast(0)
        " ; trace : " + Regex("[\\x20-\\x7e]{5,}").findAll(text.substring(from)).map { it.value }.take(60).joinToString(" | ").take(3000)
      } catch (e: Exception) {
        " ; trace illisible"
      }
      "motif ${exit.reason}, ${SimpleDateFormat("dd/MM HH:mm:ss", Locale.ROOT).format(Date(exit.timestamp))}, état ${exit.status}, importance ${exit.importance}, ${exit.pss / 1024} Mo, ${exit.description ?: "sans détail"}$trace"
    }
  }
}
