#!/usr/bin/env bash
# Assembles the single-origin site: the editor at / and the game engine under /play/.
#
#   scripts/assemble-site.sh <angular-dist> <game-dist> <out>
#
# <out> is deleted and recreated. The game's own pages are for local development
# only, so they are left out: the editor plays the games itself.
set -euo pipefail

fail() { echo "assemble-site: $*" >&2; exit 1; }

[ $# -eq 3 ] || fail "usage: $0 <angular-dist> <game-dist> <out>"
editor=$1 game=$2 out=$3

[ -f "$editor/index.html" ] || fail "no index.html in the editor dist: $editor"
[ -f "$game/engine/snake-engine.js" ] || fail "no engine/snake-engine.js in the game dist: $game"
if [ -e "$out" ] && [ ! -f "$out/staticwebapp.config.json" ]; then
  [ -z "$(ls -A "$out")" ] || fail "refusing to overwrite $out: not empty and not a previous site"
fi

rm -rf "$out"
mkdir -p "$out/play"
cp -R "$editor/." "$out/"
cp -R "$game/." "$out/play/"
rm -f "$out/play/index.html" "$out/play/charger.html" "$out/play/config.json"

echo "assemble-site: site ready in $out"
