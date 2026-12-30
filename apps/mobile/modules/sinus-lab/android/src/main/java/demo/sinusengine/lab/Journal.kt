package demo.sinusengine.lab

import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors
import java.util.zip.CRC32

/**
 * Journal de la page Audit : un fichier par ouverture de l'application, auquel des lignes sont seulement ajoutées.
 *
 * Aucun fichier existant n'est récrit, réparé, renommé ni effacé. Un arrêt pendant une écriture ne peut donc abîmer que la
 * dernière ligne du fichier en cours. Chaque ligne porte sa somme de contrôle : une ligne abîmée est reconnue et signalée,
 * et les autres restent lisibles.
 *
 * Une ligne : somme en 8 chiffres hexadécimaux, espace, nature, texte.
 */
internal class Journal(private val folder: File) {
  class Row(val kind: Char, val text: String)
  /** `damaged` : octets illisibles, laissés tels quels dans le fichier. */
  class Session(val name: String, val size: Long, val rows: List<Row>, val damaged: Int)

  private val syncing = Executors.newSingleThreadExecutor { Thread(it, "sinus-journal").apply { isDaemon = true } }
  private val out: FileOutputStream
  val name: String

  init {
    check(folder.isDirectory || folder.mkdirs()) { "dossier du journal impossible à créer" }
    var number = files(folder).maxOfOrNull(::numberOf) ?: 0
    var file: File
    // createNewFile refuse un nom déjà pris : un fichier existant n'est jamais ouvert en écriture.
    do file = File(folder, "audit-%04d.txt".format(++number)) while (!file.createNewFile())
    name = file.name
    out = FileOutputStream(file, true)
    syncFolder(folder)
    syncFolder(folder.parentFile)
  }

  /** Au retour, la ligne survit à la fermeture de l'application. Elle est gravée aussitôt après, pour survivre à une coupure. */
  @Synchronized fun add(kind: Char, text: String) {
    out.write(encode(kind, text))
    syncing.execute { runCatching { out.fd.sync() } }
  }

  /** Attend que tout soit gravé. */
  fun flush() {
    syncing.submit { out.fd.sync() }.get()
  }

  fun read(): List<Session> = files(folder).sortedBy(::numberOf).map(::read)

  companion object {
    private val NAME = Regex("audit-(\\d+)\\.txt")
    private fun numberOf(file: File) = NAME.matchEntire(file.name)!!.groupValues[1].toInt()
    fun files(folder: File) = folder.listFiles { f -> NAME.matches(f.name) }.orEmpty().toList()

    private fun sum(data: ByteArray, from: Int, to: Int) = "%08x".format(CRC32().apply { update(data, from, to - from) }.value)

    fun encode(kind: Char, text: String): ByteArray {
      val body = (kind + text.replace("\\", "\\\\").replace("\n", "\\n").replace("\r", "\\r")).toByteArray()
      return "${sum(body, 0, body.size)} ".toByteArray() + body + '\n'.code.toByte()
    }

    private fun plain(text: String): String {
      if ('\\' !in text) return text
      val out = StringBuilder()
      var i = 0
      while (i < text.length) {
        val c = text[i++]
        out.append(if (c != '\\' || i == text.length) c else when (text[i++]) { 'n' -> '\n'; 'r' -> '\r'; else -> '\\' })
      }
      return out.toString()
    }

    fun read(file: File): Session {
      val data = file.readBytes()
      val rows = ArrayList<Row>()
      var damaged = 0
      var from = 0
      while (from < data.size) {
        var to = from
        while (to < data.size && data[to] != '\n'.code.toByte()) to++
        // Sans fin de ligne, l'écriture a été coupée, même si la somme est juste.
        val good = to < data.size && to - from >= 10 && String(data, from, 9, Charsets.ISO_8859_1) == sum(data, from + 9, to) + " "
        if (good) rows.add(String(data, from + 9, to - from - 9).let { Row(it[0], plain(it.substring(1))) })
        else damaged += minOf(to + 1, data.size) - from
        from = to + 1
      }
      return Session(file.name, file.length(), rows, damaged)
    }

    /** Grave le nom d'un fichier neuf dans son dossier. Refusé par certains systèmes : sans gravité. */
    fun syncFolder(folder: File?) {
      if (folder != null) runCatching { java.nio.channels.FileChannel.open(folder.toPath(), java.nio.file.StandardOpenOption.READ).use { it.force(true) } }
    }
  }
}
