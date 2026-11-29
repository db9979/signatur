#!/bin/sh
# Automatisches Update auf dem Server (per cron alle 5 Minuten):
# Liegt auf origin/main eine neue Versionsnummer (package.json), wird aktualisiert, gebaut und neu gestartet.
# Protokoll: ./auto-deploy.log im Projektordner. Läuft nie doppelt (Sperrdatei).
# Herkunftsprüfung (optional, Standard aus): DEPLOY_VERIFY=1 in der Umgebung oder in .env verlangt, dass der neue
# Stand von origin/main mit einem vertrauten GPG- oder SSH-Schlüssel signiert ist (git verify-commit). Vorher den
# öffentlichen Schlüssel einrichten: GPG (gpg --import) oder SSH (git config gpg.ssh.allowedSignersFile …).
set -eu
cd "$(dirname "$0")/.."
LOG=auto-deploy.log
LOCK=/tmp/signatur-auto-deploy.lock
PORT=${SIGNATUR_PORT:-8081}

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }

if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +60 2>/dev/null)" ]; then rmdir "$LOCK" 2>/dev/null || true; fi
  exit 0
fi
trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT

git fetch -q origin main || { log "fetch fehlgeschlagen"; exit 1; }
local_v=$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' package.json | head -1)
remote_v=$(git show origin/main:package.json | sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' | head -1)
[ -n "$remote_v" ] || { log "keine Version auf origin/main"; exit 1; }
online_v=$(curl -s -m 5 "http://127.0.0.1:$PORT/version" || true)
[ "$local_v" = "$remote_v" ] && [ "$online_v" = "$local_v" ] && exit 0

verify=${DEPLOY_VERIFY:-$(sed -n 's/^DEPLOY_VERIFY=//p' .env 2>/dev/null | tail -1)}
if [ "${verify:-0}" = "1" ]; then
  if ! git verify-commit origin/main >/dev/null 2>&1; then
    log "Signaturprüfung fehlgeschlagen: origin/main ($(git rev-parse --short origin/main)) ist nicht vertrauenswürdig signiert – kein Update"
    exit 1
  fi
fi

log "Update $local_v -> $remote_v (online: ${online_v:-nichts})"
git pull -q --ff-only origin main >> "$LOG" 2>&1 || { log "pull fehlgeschlagen – lokale Änderungen?"; exit 1; }
if docker compose up -d --build </dev/null >> "$LOG" 2>&1; then
  sleep 10
  log "Version online: $(curl -s -m 5 "http://127.0.0.1:$PORT/version")"
else
  log "Build oder Start fehlgeschlagen"
  exit 1
fi
