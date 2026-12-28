package demo.sinusengine.frametimes

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.Debug
import android.os.Handler
import android.os.HandlerThread
import android.os.PowerManager
import android.os.Process
import android.view.FrameMetrics
import android.view.Window
import android.view.WindowManager
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.UIManager
import com.facebook.react.bridge.UIManagerListener
import com.facebook.react.common.annotations.UnstableReactNativeAPI
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.common.UIManagerType
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.lang.reflect.Field

/** Relevés de la démonstration, en lecture seule et sans autorisation. L'ordre des nombres est décrit dans src/frameTimes.ts. */
@OptIn(UnstableReactNativeAPI::class)
class FrameTimesModule : Module() {
  private val fields = intArrayOf(
    FrameMetrics.UNKNOWN_DELAY_DURATION,
    FrameMetrics.INPUT_HANDLING_DURATION,
    FrameMetrics.ANIMATION_DURATION,
    FrameMetrics.LAYOUT_MEASURE_DURATION,
    FrameMetrics.DRAW_DURATION,
    FrameMetrics.SYNC_DURATION,
    FrameMetrics.COMMAND_ISSUE_DURATION,
    FrameMetrics.SWAP_BUFFERS_DURATION,
    FrameMetrics.TOTAL_DURATION
  )
  private val frames = ArrayList<List<Double>>()
  private val mounts = ArrayList<List<Double>>()
  private val samples = ArrayList<List<Double>>()
  private var window: Window? = null
  private var uiManager: UIManager? = null
  private val handler by lazy { Handler(HandlerThread("frame-times").apply { start() }.looper) }
  private var sampling = false
  private var jsThread = 0

  /** 1. Durées qu'Android mesure pour chaque image affichée. */
  private val frameListener = Window.OnFrameMetricsAvailableListener { _, metrics, _ ->
    val gpu = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) metrics.getMetric(FrameMetrics.GPU_DURATION) / 1e6 else -1.0
    val vsync = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) metrics.getMetric(FrameMetrics.VSYNC_TIMESTAMP) / 1e6 else -1.0
    val frame = fields.map { metrics.getMetric(it) / 1e6 } + gpu + vsync
    synchronized(frames) { frames.add(frame) }
  }

  /** 2. Application de chaque image par React Native, sur le fil d'affichage. */
  private val mountListener = object : UIManagerListener {
    private var start = 0L
    private var cpu = 0L
    @Volatile private var scheduled = 0L

    override fun didScheduleMountItems(uiManager: UIManager) {
      scheduled = System.nanoTime()
    }

    override fun willMountItems(uiManager: UIManager) {
      Probe.reset()
      cpu = Debug.threadCpuTimeNanos()
      start = System.nanoTime()
    }

    override fun didMountItems(uiManager: UIManager) {
      val end = System.nanoTime()
      val spent = Debug.threadCpuTimeNanos() - cpu
      val row = listOf(end - start, spent, Probe.read(0), Probe.read(1), start - scheduled).map { it / 1e6 }
      synchronized(mounts) { mounts.add(row) }
    }

    override fun didDispatchMountItems(uiManager: UIManager) {}
    override fun willDispatchViewUpdates(uiManager: UIManager) {}
  }

  /** 3. Dix fois par seconde : cœur utilisé et fréquence de ce cœur, pour les fils d'affichage et JavaScript. */
  private val sampler = object : Runnable {
    override fun run() {
      if (!sampling) return
      val row = listOf(Process.myPid(), jsThread).flatMap { thread ->
        val core = coreOf(thread)
        listOf(core.toDouble(), frequency(core, "scaling_cur_freq"), frequency(core, "cpuinfo_max_freq"))
      }
      synchronized(samples) { samples.add(row) }
      handler.postDelayed(this, 100)
    }
  }

  private fun read(path: String): String? = try {
    File(path).readText().trim()
  } catch (e: Exception) {
    null
  }

  private fun coreOf(thread: Int): Int =
    read("/proc/self/task/$thread/stat")?.substringAfterLast(") ")?.split(" ")?.getOrNull(36)?.toIntOrNull() ?: -1

  /** En MHz, ou -1 si le téléphone refuse la lecture. */
  private fun frequency(core: Int, file: String): Double =
    if (core < 0) -1.0 else read("/sys/devices/system/cpu/cpu$core/cpufreq/$file")?.toDoubleOrNull()?.div(1000) ?: -1.0

  private fun onScreen(action: (Window) -> Unit) {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread { action(activity.window) }
  }

  private fun release() {
    sampling = false
    window?.removeOnFrameMetricsAvailableListener(frameListener)
    window = null
    uiManager?.removeUIManagerEventListener(mountListener)
    uiManager = null
  }

  private fun <T> taken(list: ArrayList<T>): List<T> = synchronized(list) { ArrayList(list).also { list.clear() } }

  override fun definition() = ModuleDefinition {
    Name("FrameTimes")

    Function("start") {
      jsThread = Process.myTid()
      listOf(frames, mounts, samples).forEach { taken(it) }
      Probe.drawings()
      onScreen {
        release()
        it.addOnFrameMetricsAvailableListener(frameListener, handler)
        window = it
        val context = appContext.reactContext as? ReactContext
        uiManager = context?.let { c -> UIManagerHelper.getUIManager(c, UIManagerType.FABRIC) }?.also { m -> m.addUIManagerEventListener(mountListener) }
        sampling = true
        handler.post(sampler)
      }
    }

    Function("stop") {
      onScreen { release() }
      mapOf("frames" to taken(frames), "mounts" to taken(mounts), "samples" to taken(samples), "drawings" to Probe.drawings())
    }

    /** Relevés depuis le dernier appel, sans arrêter la mesure : une animation de dix minutes ne doit pas les accumuler. */
    Function("take") {
      mapOf("frames" to taken(frames), "mounts" to taken(mounts), "samples" to taken(samples), "drawings" to Probe.drawings())
    }

    /** Mémoire occupée, en octets : objets Java, puis mémoire native. */
    Function("heap") {
      val runtime = Runtime.getRuntime()
      listOf((runtime.totalMemory() - runtime.freeMemory()).toDouble(), Debug.getNativeHeapAllocatedSize().toDouble())
    }

    /** Mémoire de toute l'application, en Ko : total, puis part graphique. Lecture lente, faite à côté de l'affichage. */
    AsyncFunction("total") {
      val info = Debug.MemoryInfo()
      Debug.getMemoryInfo(info)
      listOf(info.totalPss.toDouble(), info.getMemoryStat("summary.graphics")?.toDoubleOrNull() ?: -1.0)
    }

    /** Demande un nettoyage Java, pour distinguer la mémoire perdue de celle qui attend d'être rendue. */
    Function("collect") {
      Runtime.getRuntime().gc()
      Runtime.getRuntime().runFinalization()
      Runtime.getRuntime().gc()
    }

    /** Batterie en %, température en °C, branchée (1) ou non (0). */
    Function("battery") {
      val state = appContext.reactContext?.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
      val read = { name: String -> state?.getIntExtra(name, -1)?.toDouble() ?: -1.0 }
      listOf(100 * read(BatteryManager.EXTRA_LEVEL) / read(BatteryManager.EXTRA_SCALE), read(BatteryManager.EXTRA_TEMPERATURE) / 10, if (read(BatteryManager.EXTRA_PLUGGED) > 0) 1.0 else 0.0)
    }

    /** Dernières fermetures de l'application : motif d'Android, instant, mémoire en Ko. Vide avant Android 11. */
    Function("exits") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) emptyList<List<Double>>()
      else (appContext.reactContext?.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)
        ?.getHistoricalProcessExitReasons(null, 0, 5)
        ?.map { listOf(it.reason.toDouble(), it.timestamp.toDouble(), it.pss.toDouble()) } ?: emptyList<List<Double>>()
    }

    /** Mémoire Java depuis l'ouverture de l'application. */
    Function("memory") {
      listOf("bytes-allocated", "gc-count", "gc-time", "blocking-gc-count", "blocking-gc-time").map { Debug.getRuntimeStat("art.gc.$it")?.toDoubleOrNull() ?: 0.0 }
    }

    /** Fréquence de l'écran en Hz, économie d'énergie, état thermique (0 = normal, -1 = inconnu). */
    Function("device") {
      val power = appContext.reactContext?.getSystemService(Context.POWER_SERVICE) as? PowerManager
      @Suppress("DEPRECATION")
      val rate = appContext.currentActivity?.windowManager?.defaultDisplay?.refreshRate ?: 0f
      val heat = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) power?.currentThermalStatus ?: -1 else -1
      listOf(rate.toDouble(), if (power?.isPowerSaveMode == true) 1.0 else 0.0, heat.toDouble())
    }

    /** Un écran qui s'éteint fausserait la mesure. */
    Function("keepAwake") { on: Boolean ->
      onScreen {
        if (on) it.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else it.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
    }
  }
}

/** Chronomètre ajouté à react-native-svg par tools/probe.ts, dans l'APK d'essai seulement. Sans lui, les durées valent zéro. */
private object Probe {
  private val source: Class<*>? = try {
    Class.forName("com.horcrux.svg.SinusProbe")
  } catch (e: ClassNotFoundException) {
    null
  }
  private val totals: Field? = source?.getField("totals")

  fun reset() {
    (totals?.get(null) as? LongArray)?.fill(0)
  }

  fun read(kind: Int): Long = (totals?.get(null) as? LongArray)?.get(kind) ?: 0L

  @Suppress("UNCHECKED_CAST")
  fun drawings(): List<Double> = (source?.getMethod("takeDrawings")?.invoke(null) as? List<Double>) ?: emptyList()
}
