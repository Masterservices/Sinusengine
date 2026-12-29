import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import demo.sinusengine.lab.LabView
import expo.modules.kotlin.AppContext
import org.robolectric.Robolectric
import org.robolectric.Shadows.shadowOf

/** Un écran avec le vrai LabView, posé et retiré comme le ferait React Native, sur le fil d'affichage. */
internal class Stage {
  val activity: Activity = Robolectric.buildActivity(Activity::class.java).setup().get()
  private val parent = FrameLayout(activity).also(activity::setContentView)
  val density = activity.resources.displayMetrics.density
  val width = 984
  val height = 554

  fun view(id: Int, start: DoubleArray, kind: Int = 3) = LabView(activity, AppContext()).apply { source = id; level = kind; params = start }.also(::add)
  fun add(view: View) {
    parent.addView(view, ViewGroup.LayoutParams(width, height))
    view.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY))
    view.layout(0, 0, width, height)
  }
  fun clear() = parent.removeAllViews()
  fun remove(view: View) = parent.removeView(view)

  fun turn(view: LabView, params: DoubleArray) {
    view.params = params
    view.update()
  }
  fun pixels(view: View): IntArray {
    val image = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    view.draw(Canvas(image))
    return pixelsOf(image).also { image.recycle() }
  }
  /** Attend que la dernière image demandée soit celle qui est montrée. */
  fun settle(view: LabView): IntArray {
    await("image demandée jamais montrée") { shadowOf(Looper.getMainLooper()).idle(); pixels(view); view.settled }
    return pixels(view)
  }
}

internal fun await(what: String, ready: () -> Boolean) {
  val limit = System.nanoTime() + 8_000_000_000
  while (!ready()) {
    check(System.nanoTime() < limit) { what }
    Thread.sleep(1)
  }
}

/** Fils en train de préparer ou de peindre une image, lus dans leur pile d'appels : rien n'est ajouté au composant. */
internal fun painting() = Thread.getAllStackTraces().count { (_, stack) -> stack.any { it.className.endsWith("LabPainter") && it.methodName in listOf("paint", "prepare", "draw") } }
