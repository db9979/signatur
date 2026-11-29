#!/bin/sh
# Wächter für den Pi (per cron alle 5 Minuten, siehe README „Wächter einrichten“):
# Prüft http://127.0.0.1:$SIGNATUR_PORT/healthz. Antwortet der Server zweimal nicht, wird der Container neu gestartet
# und der Ausfall gemeldet: per sendmail oder curl (SMTP), falls eingerichtet. Jeder Ausfall landet außerdem in
# ./data/waechter.log – der Server liest diese Datei und meldet neue Einträge beim nächsten Start (Admin „Betrieb“,
# Mail an ADMIN_EMAIL). Gemeldet wird nur beim Wechsel (Ausfall, wieder da), nicht alle 5 Minuten.
# Einstellungen (in .env neben docker-compose.yml, alle optional):
#   ADMIN_EMAIL=…              Empfänger
#   WAECHTER_SMTP_URL=smtps://smtp.example.org:465   für curl (sonst sendmail, falls vorhanden)
#   WAECHTER_SMTP_USER=… WAECHTER_SMTP_PASS=… WAECHTER_FROM=signatur@example.org
set -eu
umask 077
cd "$(dirname "$0")/.."
PORT=${SIGNATUR_PORT:-8081}
LOG=data/waechter.log
STATE=data/.waechter-zustand
LOCK=/tmp/signatur-waechter.lock

env_get() { sed -n "s/^$1=//p" .env 2>/dev/null | tail -1 | sed 's/^"\(.*\)"$/\1/'; }
TO=${ADMIN_EMAIL:-$(env_get ADMIN_EMAIL)}
SMTP_URL=${WAECHTER_SMTP_URL:-$(env_get WAECHTER_SMTP_URL)}
SMTP_USER=${WAECHTER_SMTP_USER:-$(env_get WAECHTER_SMTP_USER)}
SMTP_PASS=${WAECHTER_SMTP_PASS:-$(env_get WAECHTER_SMTP_PASS)}
FROM=${WAECHTER_FROM:-$(env_get WAECHTER_FROM)}
FROM=${FROM:-$TO}

mkdir -p data
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +30 2>/dev/null)" ]; then rmdir "$LOCK" 2>/dev/null || true; fi
  exit 0
fi
trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }
gesund() { curl -fsS -m 10 "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1; }

melden() { # Betreff, Text
  [ -n "$TO" ] || return 0
  if [ -n "$SMTP_URL" ] && command -v curl >/dev/null 2>&1; then
    printf 'From: %s\r\nTo: %s\r\nSubject: %s\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n%s\r\n' "$FROM" "$TO" "$1" "$2" > data/.waechter-mail
    # Zugangsdaten über eine Konfigurationsdatei, nicht auf der Befehlszeile (sonst in „ps“ sichtbar)
    : > data/.waechter-curl
    [ -n "$SMTP_USER" ] && printf 'user = "%s:%s"\n' "$SMTP_USER" "$SMTP_PASS" > data/.waechter-curl
    if curl -fsS -m 30 --ssl-reqd -K data/.waechter-curl --url "$SMTP_URL" --mail-from "$FROM" --mail-rcpt "$TO" --upload-file data/.waechter-mail >/dev/null 2>&1; then
      rm -f data/.waechter-mail data/.waechter-curl
      return 0
    fi
    rm -f data/.waechter-mail data/.waechter-curl
    log "Meldung per SMTP fehlgeschlagen – steht nur hier im Protokoll"
  elif command -v sendmail >/dev/null 2>&1; then
    printf 'From: %s\nTo: %s\nSubject: %s\nContent-Type: text/plain; charset=utf-8\n\n%s\n' "$FROM" "$TO" "$1" "$2" | sendmail -t && return 0
    log "Meldung per sendmail fehlgeschlagen – steht nur hier im Protokoll"
  fi
  return 0
}

vorher=$(cat "$STATE" 2>/dev/null || echo ok)

if gesund || { sleep 10; gesund; }; then
  if [ "$vorher" != "ok" ]; then
    log "WIEDER DA: /healthz antwortet wieder"
    melden "Signatur: wieder erreichbar" "Der Server antwortet wieder ($(date '+%Y-%m-%d %H:%M'))."
  fi
  echo ok > "$STATE"
  exit 0
fi

# Ausfall: neu starten (höchstens alle 15 Minuten), danach erneut prüfen
if [ "$vorher" = "ok" ] || [ -n "$(find "$STATE" -mmin +15 2>/dev/null)" ]; then
  log "AUSFALL: /healthz antwortet nicht – starte den Container neu"
  docker compose restart signatur >/dev/null 2>&1 || docker compose up -d >/dev/null 2>&1 || log "Neustart fehlgeschlagen (docker compose)"
  echo aus > "$STATE"
  sleep 30
  if gesund; then
    log "Neustart erfolgreich"
    melden "Signatur: Ausfall, neu gestartet" "Der Server antwortete nicht und wurde neu gestartet ($(date '+%Y-%m-%d %H:%M')). Er läuft wieder."
    echo ok > "$STATE"
  elif [ "$vorher" = "ok" ]; then
    log "Nach dem Neustart weiter keine Antwort"
    melden "Signatur: AUSFALL" "Der Server antwortet nicht, auch nicht nach einem Neustart ($(date '+%Y-%m-%d %H:%M')). Bitte nachsehen: docker compose logs --tail 100"
  fi
fi
