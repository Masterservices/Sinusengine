import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import demo.sinusengine.drawing.Drawing

internal fun pixelsOf(b: Bitmap) = IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) }
internal fun different(a: IntArray, b: IntArray) = a.indices.count { a[it] != b[it] }

/** Les opérations de SinusDrawingView, sans la vue. Le calcul est celui du vrai Drawing.kt. */
internal class Reference(data: Data, val width: Int, val height: Int, private val density: Float) {
  private val scene = Drawing(data.fields, data.parts, data.ends, data.layers, data.colors)
  private val points = DoubleArray(scene.pointCount * 2)
  private val paths = scene.colors.map { Path() }
  private val paint = Paint()
  private val matrix = Matrix()

  init {
    val boxWidth = (800f * density).toDouble()
    val boxHeight = (450f * density).toDouble()
    val scale = minOf(width / boxWidth, height / boxHeight)
    matrix.postTranslate(((width - boxWidth * scale) / 2).toFloat(), ((height - boxHeight * scale) / 2).toFloat())
    matrix.preScale(scale.toFloat(), scale.toFloat())
  }

  fun pixels(params: DoubleArray): IntArray {
    scene.points(params, points)
    var contour = 0
    var i = 0
    paths.forEachIndexed { l, path ->
      path.rewind()
      repeat(scene.contours(l)) {
        val end = scene.ends[contour++] * 2
        if (i < end) {
          path.moveTo(points[i].toFloat() * density, points[i + 1].toFloat() * density)
          i += 2
          while (i < end) {
            path.lineTo(points[i].toFloat() * density, points[i + 1].toFloat() * density)
            i += 2
          }
          path.close()
        }
      }
    }
    val image = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val target = Canvas(image)
    target.concat(matrix)
    paths.forEachIndexed { l, path ->
      paint.reset()
      paint.flags = Paint.ANTI_ALIAS_FLAG or Paint.DEV_KERN_TEXT_FLAG or Paint.SUBPIXEL_TEXT_FLAG
      paint.style = Paint.Style.FILL
      paint.color = scene.colors[l]
      target.drawPath(path, paint)
    }
    return pixelsOf(image)
  }
}
