package demo.sinusengine.frametimes

import android.os.Debug
import android.os.Handler
import android.os.HandlerThread
import android.view.FrameMetrics
import android.view.Window
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Durées que le système Android mesure pour chaque image affichée. Lecture seule, aucune autorisation. */
class FrameTimesModule : Module() {
  // Ordre attendu par src/frameTimes.ts, en millisecondes.
  private val fields = intArrayOf(
    FrameMetrics.ANIMATION_DURATION,
    FrameMetrics.LAYOUT_MEASURE_DURATION,
    FrameMetrics.DRAW_DURATION,
    FrameMetrics.SYNC_DURATION,
    FrameMetrics.COMMAND_ISSUE_DURATION,
    FrameMetrics.SWAP_BUFFERS_DURATION,
    FrameMetrics.TOTAL_DURATION,
    FrameMetrics.UNKNOWN_DELAY_DURATION,
    FrameMetrics.INPUT_HANDLING_DURATION
  )
  private val frames = ArrayList<List<Double>>()
  private var window: Window? = null
  private val handler by lazy { Handler(HandlerThread("frame-times").apply { start() }.looper) }
  private val listener = Window.OnFrameMetricsAvailableListener { _, metrics, _ ->
    val frame = fields.map { metrics.getMetric(it) / 1e6 }
    synchronized(frames) { frames.add(frame) }
  }

  private fun onScreen(action: (Window) -> Unit) {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread { action(activity.window) }
  }

  private fun release() {
    window?.removeOnFrameMetricsAvailableListener(listener)
    window = null
  }

  override fun definition() = ModuleDefinition {
    Name("FrameTimes")

    Function("start") {
      synchronized(frames) { frames.clear() }
      onScreen {
        release()
        it.addOnFrameMetricsAvailableListener(listener, handler)
        window = it
      }
    }

    Function("stop") {
      onScreen { release() }
      synchronized(frames) { ArrayList(frames) }
    }

    /** Mémoire Java depuis l'ouverture de l'application : octets créés, nombre de nettoyages, leur durée en millisecondes. */
    Function("memory") {
      listOf("art.gc.bytes-allocated", "art.gc.gc-count", "art.gc.gc-time").map { Debug.getRuntimeStat(it).toDoubleOrNull() ?: 0.0 }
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
