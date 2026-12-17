#!/usr/bin/env bash
# Assembles the single-origin site: the editor at / and the game at /play/.
#
#   scripts/assemble-site.sh <angular-dist> <game-dist> <out>
#
# <out> is deleted and recreated. To write <out>/play/config.json, set all of
# API_URL, AUTH0_DOMAIN, AUTH0_CLIENT_ID and AUTH0_AUDIENCE; with none of them
# the config.json that ships in the game's dist is kept.
set -euo pipefail

fail() { echo "assemble-site: $*" >&2; exit 1; }

[ $# -eq 3 ] || fail "usage: $0 <angular-dist> <game-dist> <out>"
editor=$1 game=$2 out=$3

[ -f "$editor/index.html" ] || fail "no index.html in the editor dist: $editor"
[ -f "$game/index.html" ] || fail "no index.html in the game dist: $game"
if [ -e "$out" ] && [ ! -f "$out/staticwebapp.config.json" ]; then
  [ -z "$(ls -A "$out")" ] || fail "refusing to overwrite $out: not empty and not a previous site"
fi

config_vars=(API_URL AUTH0_DOMAIN AUTH0_CLIENT_ID AUTH0_AUDIENCE)
missing=()
for name in "${config_vars[@]}"; do
  [ -n "${!name:-}" ] || missing+=("$name")
done
if [ ${#missing[@]} -gt 0 ] && [ ${#missing[@]} -lt ${#config_vars[@]} ]; then
  fail "incomplete game configuration, missing: ${missing[*]}"
fi

rm -rf "$out"
mkdir -p "$out/play"
cp -R "$editor/." "$out/"
cp -R "$game/." "$out/play/"

if [ ${#missing[@]} -eq 0 ]; then
  export "${config_vars[@]}"
  node -e '
    const e = process.env;
    console.log(JSON.stringify({
      apiUrl: e.API_URL,
      auth0: { domain: e.AUTH0_DOMAIN, clientId: e.AUTH0_CLIENT_ID, audience: e.AUTH0_AUDIENCE },
    }, null, 2));
  ' > "$out/play/config.json"
fi

echo "assemble-site: site ready in $out"
