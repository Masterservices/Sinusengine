#!/usr/bin/env bash
# Compile Hermes pour cet ordinateur, à la version exacte d'Expo 54 ou 58.
#   tools/build-hermes.sh 58 /dossier/de/sortie
# Il faut git, cmake, ninja, un compilateur C++ et libicu-dev.
set -euo pipefail
case "$1" in
  54) tag=hermes-2025-07-07-RNv0.81.0-e0fc67142ec0763c6b6153ca2bf96df815539782; commit=e0fc67142ec0763c6b6153ca2bf96df815539782 ;;
  58) tag=hermes-v260318099.0.5; commit=9a115f15785851f4ff2747ebb090ddd066fc8ad2 ;;
  *) echo "Version d'Expo attendue : 54 ou 58" >&2; exit 1 ;;
esac
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git -c advice.detachedHead=false clone -q --depth 1 --branch "$tag" https://github.com/facebook/hermes "$work/src"
[ "$(git -C "$work/src" rev-parse HEAD)" = "$commit" ] || { echo "Le tag $tag a changé" >&2; exit 1; }
cmake -S "$work/src" -B "$work/build" -G Ninja -DCMAKE_BUILD_TYPE=Release -DHERMES_ENABLE_TEST_SUITE=OFF > "$work/log" 2>&1 || { tail -n 40 "$work/log"; exit 1; }
ninja -C "$work/build" hermes > "$work/log" 2>&1 || { tail -n 40 "$work/log"; exit 1; }
mkdir -p "$2"
cp "$work/build/bin/hermes" "$2/hermes"
