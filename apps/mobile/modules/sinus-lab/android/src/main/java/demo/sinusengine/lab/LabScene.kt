package demo.sinusengine.lab

import java.math.BigDecimal
import java.math.RoundingMode
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.abs
import kotlin.math.floor

/** Au-dessous, partager le travail coûterait plus qu'il ne rapporte. */
private const val PIECE = 2000

internal object LabScenes {
  private val all = ConcurrentHashMap<Int, LabScene>()
  private val next = AtomicInteger(1)
  fun get(id: Int): LabScene? = all[id]
  fun add(scene: LabScene): Int = next.getAndIncrement().also { all[it] = scene }
  fun remove(id: Int) {
    all.remove(id)
  }
}

/**
 * Essai, à côté de la référence (modules/sinus-drawing), qui n'est pas modifiée. Mêmes données que Drawing.kt.
 *
 * Optimisation 1 : une lettre répétée est déformée une seule fois par image. La somme « repos + mouvement » ne dépend pas
 * de l'emplacement ; seuls le décalage et l'arrondi en dépendent. Les opérations et leur ordre sont ceux de la référence.
 *
 * Une scène ne change plus après sa création : plusieurs fils et plusieurs composants peuvent la lire. Les lettres déformées
 * vont dans un tableau fourni par l'appelant, jamais partagé.
 */
internal class LabScene(
  private val fields: DoubleArray,
  private val parts: DoubleArray,
  private val ends: IntArray,
  private val layers: IntArray,
  val colors: IntArray
) {
  /** Suite de morceaux d'un même calque, avec leurs contours. */
  class Group(val layer: Int, val fromPart: Int, val toPart: Int, val fromContour: Int, val firstPoint: Int)

  private class Shape(val from: Int, val count: Int, val layer: Int, val at: Int)

  private val shapes = ArrayList<Shape>()
  /** Par morceau : place de sa forme déformée. */
  private val placeOf = IntArray(parts.size / 4)
  /** Taille du tableau à donner à [deform] puis à [draw] : x, y de chaque point distinct, avant décalage. */
  val movedSize: Int
  val pointCount: Int
  val paramCount: Int
  /** Chaque calque entier. */
  val whole: List<Group>
  /** Chaque calque coupé entre deux lettres, en parts à peu près égales. */
  val pieces: List<Group>

  init {
    require(layers.size == colors.size * 3) { "calques incomplets" }
    val known = HashMap<Triple<Int, Int, Int>, Shape>()
    val (big, small) = Pair(ArrayList<Group>(), ArrayList<Group>())
    var (points, params, part, contour) = intArrayOf(0, 0, 0, 0)
    var size = 0
    for (l in colors.indices) {
      val stride = stride(l)
      val waves = layers[l * 3]
      require(waves >= 0 && part + layers[l * 3 + 1] <= parts.size / 4) { "morceaux manquants" }
      val (firstPart, firstContour, firstPoint) = Triple(part, contour, points)
      var (startPart, startContour, startPoint) = Triple(part, contour, points)
      var total = 0
      for (p in part until part + layers[l * 3 + 1]) total += parts[p * 4 + 1].toInt()
      val enough = maxOf(PIECE, total / 16)
      repeat(layers[l * 3 + 1]) {
        val from = parts[part * 4].toInt()
        val count = parts[part * 4 + 1].toInt()
        require(from >= 0 && count >= 0 && from.toLong() + count.toLong() * stride <= fields.size) { "points manquants" }
        if (points - startPoint >= enough) {
          small.add(Group(l, startPart, part, startContour, startPoint))
          startPart = part
          startContour = contour
          startPoint = points
        }
        val shape = known.getOrPut(Triple(from, count, l)) { Shape(from, count, l, size).also { size += 2 * count; shapes.add(it) } }
        placeOf[part] = shape.at
        points += count
        while (contour < ends.size && ends[contour] <= points && contour < firstContour + layers[l * 3 + 2]) contour++
        part++
      }
      if (part > startPart) small.add(Group(l, startPart, part, startContour, startPoint))
      if (part > firstPart) big.add(Group(l, firstPart, part, firstContour, firstPoint))
      require(contour == firstContour + layers[l * 3 + 2] && (contour == 0 || ends[contour - 1] == points)) { "contours incomplets" }
      params += 6 + 2 * waves
    }
    require(contour == ends.size) { "contours en trop" }
    for (i in 1 until ends.size) require(ends[i] >= ends[i - 1]) { "contours en désordre" }
    pointCount = points
    paramCount = params
    movedSize = size
    whole = big
    pieces = small
  }

  private fun stride(layer: Int) = 2 + 4 * layers[layer * 3]
  /** Place des paramètres d'un calque. */
  private val paramsAt = IntArray(colors.size).also { for (l in 1 until it.size) it[l] = it[l - 1] + 6 + 2 * layers[(l - 1) * 3] }

  /** Une fois par image, avant [draw]. */
  fun deform(params: DoubleArray, moved: DoubleArray) {
    require(params.size == paramCount) { "${params.size} paramètres au lieu de $paramCount" }
    for (shape in shapes) {
      val waves = layers[shape.layer * 3]
      val stride = stride(shape.layer)
      val at = paramsAt[shape.layer] + 6
      var i = shape.from
      var to = shape.at
      repeat(shape.count) {
        var moveX = 0.0
        var moveY = 0.0
        for (w in 0 until waves) {
          val cos = params[at + 2 * w]
          val sin = params[at + 2 * w + 1]
          val j = i + 2 + 4 * w
          moveX += fields[j] * cos + fields[j + 1] * sin
          moveY += fields[j + 2] * cos + fields[j + 3] * sin
        }
        moved[to++] = fields[i] + moveX
        moved[to++] = fields[i + 1] + moveY
        i += stride
      }
    }
  }

  /** Donne les points d'un groupe, dans l'ordre. `first` : début de contour ; `last` : fin de contour. */
  inline fun draw(group: Group, params: DoubleArray, moved: DoubleArray, point: (x: Double, y: Double, first: Boolean, last: Boolean) -> Unit) {
    val at = paramsAt[group.layer]
    val a = params[at]
    val b = params[at + 1]
    val c = params[at + 2]
    val d = params[at + 3]
    val e = params[at + 4]
    val f = params[at + 5]
    var contour = group.fromContour
    var n = group.firstPoint
    var first = true
    for (part in group.fromPart until group.toPart) {
      var i = placeOf[part]
      val dx = parts[part * 4 + 2]
      val dy = parts[part * 4 + 3]
      val stop = i + 2 * parts[part * 4 + 1].toInt()
      while (i < stop) {
        // Contours vides : rien à dessiner.
        while (ends[contour] <= n) contour++
        val x = moved[i] + dx
        val y = moved[i + 1] + dy
        i += 2
        n++
        val last = n == ends[contour]
        point(hundredths(a * x + c * y + e), hundredths(b * x + d * y + f), first, last)
        first = last
      }
    }
  }
}

/** Copie exacte de la référence (modules/sinus-drawing, Drawing.kt). */
internal fun hundredths(v: Double): Double {
  val scaled = v * 100
  val low = floor(scaled)
  val rest = scaled - low
  if (abs(scaled) < 1e9 && abs(rest - 0.5) > 1e-6) return (if (rest < 0.5) low else low + 1) / 100 + 0.0
  return BigDecimal(v).setScale(2, RoundingMode.HALF_UP).toDouble() + 0.0
}
