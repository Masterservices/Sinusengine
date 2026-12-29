#!/usr/bin/env bash
# reproduce.sh <dossier des scènes> [tours] : les essais de ReattachTest sur la version 52321a2, qui doit échouer.
set -u
cd "$(dirname "$0")"
old=build/52321a2; mkdir -p "$old"
for f in LabScene LabPainter LabView; do
  git show "52321a2:apps/mobile/modules/sinus-lab/android/src/main/java/demo/sinusengine/lab/$f.kt" > "$old/$f.kt"
done
# Cette partie était dans SinusLabModule.kt.
cat > "$old/LabScenes.kt" <<'K'
package demo.sinusengine.lab

internal object LabScenes {
  private val all = java.util.concurrent.ConcurrentHashMap<Int, LabScene>()
  fun get(id: Int) = all[id]
  fun add(scene: LabScene) = (all.size + 1).also { all[it] = scene }
}
K
gradle -q test --tests ReattachTest "-Plab=$old" "-Pscenes=$(realpath "$1")" "-Prounds=${2:-3}"
