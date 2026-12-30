// Banc d'essai du module sinus-lab, sans téléphone ni SDK Android : voir README.md.
plugins { id("org.jetbrains.kotlin.jvm") version "2.1.21" }

val mirror = "https://maven-central.storage-download.googleapis.com/maven2"
repositories { maven(mirror); mavenCentral() }
// Remplacés par src/stubs : seul Google les distribue.
configurations.all { exclude(group = "androidx.test"); exclude(group = "androidx.test.espresso") }
dependencies {
  compileOnly("org.robolectric:android-all:12-robolectric-7732740")
  testImplementation("org.robolectric:android-all:12-robolectric-7732740")
  testImplementation("org.robolectric:robolectric:4.18.1")
  testImplementation("junit:junit:4.13.2")
}

/** Sources du module à essayer. -Plab=<dossier> : une version antérieure. */
val lab = (findProperty("lab") ?: "../android/src/main/java").toString()
kotlin.sourceSets["main"].kotlin.apply {
  srcDirs("src/stubs/kotlin", lab, "../../sinus-drawing/android/src/main/java")
  exclude("**/lab/SinusLabModule.kt", "**/Witness.kt", "**/demo/sinusengine/lab/Presented.kt", "**/SinusDrawing*.kt")
}
sourceSets["main"].java.srcDirs("src/stubs/java")
tasks.test {
  maxHeapSize = "3g"
  forkEvery = 1
  outputs.upToDateWhen { false }
  testLogging { events("failed"); exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL }
  systemProperty("robolectric.dependency.repo.url", mirror)
  systemProperty("scenes", file((findProperty("scenes") ?: "build/scenes").toString()).path)
  for (k in listOf("rounds", "raw")) findProperty(k)?.let { systemProperty(k, it.toString()) }
}
// Une version antérieure n'a pas Generation.kt : seuls les essais qui reproduisent ses défauts s'y appliquent.
if (hasProperty("lab")) kotlin.sourceSets["test"].kotlin.exclude("LifecycleTest.kt", "PixelsTest.kt", "ParallelTest.kt", "JournalTest.kt", "WorkTest.kt")
