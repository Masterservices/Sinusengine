import demo.sinusengine.lab.Backup
import demo.sinusengine.lab.Journal
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Random
import java.util.zip.ZipInputStream

/** Écrit des lignes sans fin et annonce chacune : tué de l'extérieur par `tué en pleine écriture`. */
object Writer {
  @JvmStatic fun main(args: Array<String>) {
    val journal = Journal(File(args[0]))
    println("fichier ${journal.name}")
    for (i in 0 until 1_000_000) {
      journal.add('L', "ligne $i ${"é".repeat(i * 37 % 4000)}")
      println(i)
    }
  }
}

/** Conservation des résultats : voir Journal.kt et Backup.kt. */
class JournalTest {
  @get:Rule val place = TemporaryFolder()
  private val folder get() = File(place.root, "journal")
  private fun texts(s: Journal.Session) = s.rows.map { "${it.kind}${it.text}" }

  @Test fun `une ouverture ne touche a aucun fichier existant`() {
    val lines = listOf("L« Phrase » : 25,3 µs \\n vrai \\ faux\nseconde ligne\r", "DDix minutes", "D", "L", "L\u0000zéro")
    for (n in 1..5) {
      val before = folder.listFiles().orEmpty().associate { it.name to Backup.sha256(it.readBytes()) }
      val journal = Journal(folder)
      assertEquals("audit-%04d.txt".format(n), journal.name)
      lines.forEach { journal.add(it[0], it.substring(1)) }
      journal.flush()
      for ((name, sum) in before) assertEquals(name, sum, Backup.sha256(File(folder, name).readBytes()))
      assertEquals(List(n) { lines }, journal.read().map(::texts))
      assertEquals(0, journal.read().sumOf { it.damaged })
    }
  }

  @Test fun `coupe a chaque octet, toutes les lignes finies restent lisibles`() {
    val journal = Journal(folder)
    val lines = List(12) { "résultat $it : ${"x".repeat(it * 7)}" }
    lines.forEach { journal.add('L', it) }
    journal.flush()
    val whole = File(folder, journal.name).readBytes()
    val ends = whole.indices.filter { whole[it] == '\n'.code.toByte() }
    val cut = File(place.root, "audit-0009.txt")
    for (size in 0..whole.size) {
      cut.writeBytes(whole.copyOf(size))
      val read = Journal.read(cut)
      val complete = ends.count { it < size }
      assertEquals("coupure à $size", lines.take(complete), read.rows.map { it.text })
      assertEquals(size - (if (complete == 0) 0 else ends[complete - 1] + 1), read.damaged)
      assertArrayEquals("fichier abîmé modifié", whole.copyOf(size), cut.readBytes())
    }
  }

  @Test fun `octets changes ou nuls au milieu, le reste est recupere et rien n'est rendu faux`() {
    val journal = Journal(folder)
    val lines = List(40) { "résultat $it" }
    lines.forEach { journal.add('L', it) }
    journal.flush()
    val whole = File(folder, journal.name).readBytes()
    val random = Random(3)
    val file = File(place.root, "audit-0009.txt")
    repeat(2000) { round ->
      val data = whole.copyOf()
      val from = random.nextInt(data.size)
      val to = minOf(data.size, from + 1 + random.nextInt(60))
      for (i in from until to) data[i] = if (round % 2 == 0) 0 else random.nextInt(256).toByte()
      file.writeBytes(data)
      val read = Journal.read(file)
      assertTrue("ligne inventée", lines.containsAll(read.rows.map { it.text }))
      assertTrue("trop de lignes perdues", read.rows.size >= lines.size - 8)
      if (!data.contentEquals(whole)) assertTrue("dégât non signalé", read.damaged > 0)
    }
  }

  @Test fun `tue en pleine ecriture, aucune ligne annoncee n'est perdue`() {
    val random = Random(5)
    var most = 0
    for (round in 1..12) {
      val child = ProcessBuilder(File(System.getProperty("java.home"), "bin/java").path, "-Xmx64m", "-cp", System.getProperty("java.class.path"), "Writer", folder.path).redirectError(ProcessBuilder.Redirect.DISCARD).start()
      val lines = child.inputStream.bufferedReader()
      val name = lines.readLine().removePrefix("fichier ")
      Thread { Thread.sleep(20L + random.nextInt(120)); child.destroyForcibly() }.start()
      var told = -1
      while (true) told = (runCatching { lines.readLine() }.getOrNull() ?: break).toIntOrNull() ?: told
      child.waitFor()
      val read = Journal.read(File(folder, name))
      assertTrue("tour $round : $told annoncées, ${read.rows.size} lues", read.rows.size > told)
      read.rows.forEachIndexed { i, row -> assertTrue(row.text.startsWith("ligne $i ")) }
      most = maxOf(most, read.rows.size)
    }
    println("MESURE j 12 processus tués en pleine écriture, jusqu'à $most lignes, aucune perdue")
    assertEquals(12, Journal.files(folder).size)
  }

  private fun put(name: String, data: ByteArray) = File(place.root, name).writeBytes(data)

  @Test fun `sauvegarde a l'octet pres, meme illisible, jamais remplacee`() {
    val zeros = ByteArray(900)
    put("audit.json", zeros)
    put("audit-archive-1.json", "[\"ancien\"]".toByteArray())
    put("limites.json", "{\"opening\":2".toByteArray())
    put("temoin.txt", "10:00:00 début\n".toByteArray())
    put("autre.bin", byteArrayOf(1))
    val backup = Backup(place.root)
    val first = backup.run(0)
    assertEquals(4, first.size)
    assertArrayEquals(zeros, File(place.root, "sauvegardes/${first.single { it.endsWith("-audit.json") }}").readBytes())
    assertEquals("rien de neuf, rien à copier", emptyList<String>(), backup.run(0))
    // Même seconde, contenu changé : une copie de plus, jamais à la place d'une autre.
    put("limites.json", "{\"opening\":3}".toByteArray())
    put("temoin.txt", "10:00:00 début\n10:01:00 fin\n".toByteArray())
    assertEquals(1, backup.run(0).size)
    assertEquals(5, backup.count())
    assertEquals(emptyList<String>(), backup.wrong())
    assertArrayEquals("original modifié", zeros, File(place.root, "audit.json").readBytes())
    File(place.root, "sauvegardes/${first[0]}").appendText("x")
    assertEquals(listOf(first[0]), backup.wrong())
  }

  @Test fun `copie complete en zip, empreintes comprises`() {
    put("audit.json", ByteArray(20))
    put("temoin.txt", "t".toByteArray())
    Journal(folder).apply { add('L', "un"); flush() }
    val backup = Backup(place.root).also { it.run() }
    val out = ByteArrayOutputStream()
    val count = backup.zip(out)
    val found = HashMap<String, ByteArray>()
    ZipInputStream(out.toByteArray().inputStream()).use { zip -> while (true) found[(zip.nextEntry ?: break).name] = zip.readBytes() }
    assertEquals(count + 1, found.size)
    val sums = String(found.getValue("EMPREINTES.txt")).trim().lines()
    assertEquals(count, sums.size)
    for (line in sums) assertEquals(line.take(64), Backup.sha256(found.getValue(line.drop(66))))
    assertTrue("journal/audit-0001.txt" in found && "audit.json" in found)
  }
}
