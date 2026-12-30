package demo.sinusengine.lab

import java.io.File
import java.io.FileOutputStream
import java.io.OutputStream
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Copies des résultats, faites à l'ouverture de l'application, avant qu'une page ne puisse écrire. Les fichiers d'origine
 * sont seulement lus. Une copie n'est jamais remplacée ni effacée, et n'est gardée qu'après relecture de son empreinte.
 */
internal class Backup(private val files: File) {
  private val folder = File(files, "sauvegardes")
  private val index = File(folder, "SHA256SUMS")

  /** Fichiers des versions précédentes et de la page Limites. Le nouveau journal n'en a pas besoin : il n'est jamais récrit. */
  private val known = Regex("(audit|audit-archive-\\d+|limites)\\.json|temoin(-\\d+)?\\.txt")
  fun originals() = files.listFiles { f -> f.isFile && known.matches(f.name) }.orEmpty().sortedBy { it.name }

  /** Noms des copies ajoutées. */
  fun run(now: Long = System.currentTimeMillis()): List<String> {
    val added = ArrayList<String>()
    val done = if (index.exists()) index.readText() else ""
    for (file in originals()) {
      val data = file.readBytes()
      val sum = sha256(data)
      // Le témoin grandit à chaque essai : une copie suffit, son contenu n'est jamais récrit.
      if (done.lines().any { it.startsWith(sum) && it.endsWith("-${file.name}") } || (file.name == "temoin.txt" && done.contains("-temoin.txt\n"))) continue
      check(folder.isDirectory || folder.mkdirs()) { "dossier des sauvegardes impossible à créer" }
      var name: String
      var extra = 0
      do name = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(Date(now)) + (if (extra > 0) "-$extra" else "") + "-${file.name}" while (File(folder, name).exists().also { extra++ })
      val copy = File(folder, name)
      write(copy, data)
      check(sha256(copy.readBytes()) == sum) { "copie différente de l'original : $name" }
      FileOutputStream(index, true).use {
        it.write("$sum  $name\n".toByteArray())
        it.fd.sync()
      }
      added.add(name)
    }
    if (added.isNotEmpty()) {
      Journal.syncFolder(folder)
      Journal.syncFolder(files)
    }
    return added
  }

  private fun write(file: File, data: ByteArray) = FileOutputStream(file).use {
    it.write(data)
    it.fd.sync()
  }

  /** Chaque copie contre son empreinte. Rend les noms de celles qui ne correspondent plus. */
  fun wrong(): List<String> = (if (index.exists()) index.readLines() else emptyList()).filter { it.length > 66 }.mapNotNull { line ->
    line.substring(66).takeIf { name -> File(folder, name).let { !it.exists() || sha256(it.readBytes()) != line.substring(0, 64) } }
  }
  fun count() = if (index.exists()) index.readLines().size else 0

  /** Tous les résultats dans une archive zip, avec l'empreinte de chaque fichier. Rend le nombre de fichiers. */
  fun zip(to: OutputStream): Int {
    val all = originals() + listOf("journal", "sauvegardes").flatMap { File(files, it).listFiles().orEmpty().sortedBy { f -> f.name } }
    val sums = StringBuilder()
    ZipOutputStream(to).use { zip ->
      fun put(name: String, data: ByteArray) {
        zip.putNextEntry(ZipEntry(name))
        zip.write(data)
        zip.closeEntry()
      }
      for (file in all) {
        val data = file.readBytes()
        val name = file.relativeTo(files).path
        sums.append("${sha256(data)}  $name\n")
        put(name, data)
      }
      put("EMPREINTES.txt", sums.toString().toByteArray())
    }
    return all.size
  }

  companion object {
    fun sha256(data: ByteArray) = MessageDigest.getInstance("SHA-256").digest(data).joinToString("") { "%02x".format(it) }

    /** Ce qu'on peut dire d'un fichier illisible sans y toucher. */
    fun describe(file: File): String {
      val data = file.readBytes()
      val head = data.take(48).joinToString("") { "%02x".format(it) }
      return "${file.name}, ${data.size} octets dont ${data.count { it == 0.toByte() }} nuls, empreinte ${sha256(data)}, début $head"
    }
  }
}
