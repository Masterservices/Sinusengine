package demo.sinusengine.drawing

import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.abs
import kotlin.math.floor

/**
 * Une scène reçue une seule fois. Chaque image n'apporte ensuite que quelques nombres.
 *
 * Pour chaque point : x, y au repos, puis, par onde, les parts sinus et cosinus de x, puis de y.
 * Une onde vaut sin θ · cos φ + cos θ · sin φ : la formule de AnimatedText, avec les mêmes opérations dans le même ordre.
 *
 * @param parts par morceau : place dans [fields], nombre de points, décalages x et y
 * @param ends nombre de points à la fin de chaque contour, pour toute la scène
 * @param layers par calque : nombre d'ondes, de morceaux et de contours
 */
internal class Drawing(
  private val fields: DoubleArray,
  private val parts: DoubleArray,
  val ends: IntArray,
  private val layers: IntArray,
  val colors: IntArray
) {
  val pointCount: Int
  private val paramCount: Int

  init {
    require(layers.size == colors.size * 3) { "calques incomplets" }
    var (points, params, part, contour) = intArrayOf(0, 0, 0, 0)
    for (l in colors.indices) {
      val stride = stride(l)
      require(layers[l * 3] >= 0 && part + layers[l * 3 + 1] <= parts.size / 4) { "morceaux manquants" }
      repeat(layers[l * 3 + 1]) {
        val from = parts[part * 4].toInt()
        val count = parts[part * 4 + 1].toInt()
        require(from >= 0 && count >= 0 && from.toLong() + count.toLong() * stride <= fields.size) { "points manquants" }
        points += count
        part++
      }
      contour += layers[l * 3 + 2]
      require(contour <= ends.size && (contour == 0 || ends[contour - 1] == points)) { "contours incomplets" }
      params += 6 + 2 * layers[l * 3]
    }
    require(contour == ends.size) { "contours en trop" }
    for (i in 1 until ends.size) require(ends[i] >= ends[i - 1]) { "contours en désordre" }
    pointCount = points
    paramCount = params
  }

  private fun stride(layer: Int) = 2 + 4 * layers[layer * 3]
  fun contours(layer: Int) = layers[layer * 3 + 2]

  /** [params], par calque : la transformation a, b, c, d, e, f, puis cos φ et sin φ de chaque onde. */
  fun points(params: DoubleArray, out: DoubleArray) {
    require(params.size == paramCount) { "${params.size} paramètres au lieu de $paramCount" }
    require(out.size == pointCount * 2) { "place insuffisante" }
    var at = 0
    var part = 0
    var to = 0
    for (l in colors.indices) {
      val waves = layers[l * 3]
      val stride = stride(l)
      val a = params[at]
      val b = params[at + 1]
      val c = params[at + 2]
      val d = params[at + 3]
      val e = params[at + 4]
      val f = params[at + 5]
      at += 6
      repeat(layers[l * 3 + 1]) {
        var i = parts[part * 4].toInt()
        val dx = parts[part * 4 + 2]
        val dy = parts[part * 4 + 3]
        repeat(parts[part * 4 + 1].toInt()) {
          var moveX = 0.0
          var moveY = 0.0
          for (w in 0 until waves) {
            val cos = params[at + 2 * w]
            val sin = params[at + 2 * w + 1]
            val j = i + 2 + 4 * w
            moveX += fields[j] * cos + fields[j + 1] * sin
            moveY += fields[j + 2] * cos + fields[j + 3] * sin
          }
          val x = fields[i] + moveX + dx
          val y = fields[i + 1] + moveY + dy
          out[to++] = hundredths(a * x + c * y + e)
          out[to++] = hundredths(b * x + d * y + f)
          i += stride
        }
        part++
      }
      at += 2 * waves
    }
  }
}

/** Arrondi à deux décimales du moteur (packages/shape/src/svg.ts) : près d'une égalité, la valeur exacte décide, comme toFixed. */
internal fun hundredths(v: Double): Double {
  val scaled = v * 100
  val low = floor(scaled)
  val rest = scaled - low
  if (abs(scaled) < 1e9 && abs(rest - 0.5) > 1e-6) return (if (rest < 0.5) low else low + 1) / 100 + 0.0
  return BigDecimal(v).setScale(2, RoundingMode.HALF_UP).toDouble() + 0.0
}
