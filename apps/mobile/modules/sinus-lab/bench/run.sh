#!/usr/bin/env bash
# run.sh [options de gradle test] : prépare les scènes, puis lance les essais du module sinus-lab sans téléphone.
set -euo pipefail
cd "$(dirname "$0")"
root=$(cd ../../../../.. && pwd)
"$root/node_modules/.bin/esbuild" scenes.ts --bundle --platform=node --format=cjs --log-level=warning --outfile=build/scenes.cjs
node build/scenes.cjs build/scenes "$root/fonts"
gradle -q test "$@"
