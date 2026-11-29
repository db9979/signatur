# Signatur

Rundenbasiertes Browserspiel über Schiffssignaturen: Ein Kriegsschiff muss durch feindliches Küstenwasser,
ohne gefunden zu werden – und wenn doch, die Kette vom Entdecken bis zum Treffer unterbrechen.
Handy zuerst, offline spielbar (PWA), eigenständig auslieferbar.

- `docs/REGELN.md` – Regelwerk, Simulationsergebnisse und Entscheidungen
- `packages/signatur-core` – Spielregeln als reine Funktionen (keine Fremdpakete), Tests, Simulation
- `apps/signatur` – Oberfläche (Vite, React, Tailwind, SVG-Karte)
- `apps/server` – Server (Node 22, SQLite): liefert das Spiel aus, Konten, Bestenliste, E-Mail, Admin-Bereich

## Entwickeln

    npm install
    npm test          # Regeltests
    npm run sim       # Simulation der drei Spielweisen
    npm run dev       # Spiel lokal
    npm run e2e       # Durchspieltest (Playwright)
    npm run server:dev   # Server mit Mails als Datei (.data/mails), nach npm run build
    npm run e2e:server   # Durchlauf gegen den Container (Konto, Bestenliste, Admin)
    npm run anleitung    # Anleitung (PDF) neu erzeugen: Bilder aus dem Spiel, Zahlen aus den Regeln

## Anleitung

Die Spielanleitung (`apps/signatur/public/anleitung/signatur-anleitung.pdf`, im Spiel unter
`/anleitung/signatur-anleitung.pdf`) entsteht vollständig automatisch: Kapitel als TSX unter `docs/anleitung/src/kapitel`,
alle Zahlen aus `RULES`, Einheitenseiten aus denselben Daten wie die Bildkarten, Bildschirmfotos per Playwright aus dem
gebauten Spiel (Handy und PC, feste Startwerte, Server mit `MAIL_MODE=datei`). **Vor jedem Release `npm run anleitung`**
und das PDF mit einchecken – `npm test` schlägt fehl, wenn die Anleitung nicht zur Version in `package.json` passt.
Nach Änderungen an der Oberfläche genügt ebenfalls `npm run anleitung`; fehlt ein Element, meldet das Skript die
betroffene Markierung. Schneller: `--ohne-bau` (Spiel schon gebaut), `--ohne-bilder` (nur Text), `--nur start,fahrt`
(nur diese Fotos). Die HTML-Fassung liegt danach in `docs/anleitung/ausgabe/html`.

## Ausliefern

    docker compose up -d --build

Ein Container (Node 22) auf Port 8081, Daten im Volume `./data` (Datenbank, tägliche Sicherungen für 7 Tage,
VAPID-Schlüssel). Einstellungen in `.env` neben dem Repo (Vorlage `.env.example`): `APP_SECRET` (ohne ihn kein
Mailversand; mindestens 32 Zeichen, z. B. `openssl rand -base64 32`), `ADMIN_EMAIL` (erste Registrierung damit wird
Admin), `PUBLIC_URL`. SMTP richtet der Admin im Spiel ein. Solo bleibt ohne Konto und offline spielbar.
Adresse: https://signatur.metaluna9.i234.me

Ohne eingerichteten Mailversand steht für das Admin-Konto im Server-Protokoll (`docker compose logs signatur`) nur ein
Link zum Passwort-Setzen; damit setzt der Betreiber sein eigenes Passwort und schaltet das Konto frei.

Weitere Einstellungen in `.env` (alle optional):

| Variable | Bedeutung |
|---|---|
| `TRUST_PROXY` | IP-Adresse(n) oder Netze des Reverse-Proxys, durch Komma getrennt (siehe unten). `1` = Altwert, mit Warnung |
| `SIGNATUR_BIND` / `SIGNATUR_PORT` | Adresse und Port auf dem Host (Standard `0.0.0.0` und `8081`) |
| `SPIELDATEN_TAGESBUDGET` | höchstens so viele anonyme Spieldaten-Sätze je Tag insgesamt (Standard 5000) |
| `DB_WARN_MB` | Überwachung warnt ab dieser Datenbankgröße (Standard 500) |
| `NODE_IMAGE` | Basis-Image, z. B. auf einen Digest festgenagelt (siehe unten) |
| `DEPLOY_VERIFY` | `1` = Auto-Deploy nur mit signiertem Stand (siehe unten), Standard aus |
| `WAECHTER_SMTP_URL` / `_USER` / `_PASS` / `WAECHTER_FROM` | Mailversand des Wächters per curl (siehe unten) |

### Betrieb hinter Proxy

Die Ratenbegrenzung (Anmelden, Registrierung, Spieldaten, Fehlerberichte) richtet sich nach der Absenderadresse. Hinter
einem Reverse-Proxy steht sie im Kopf `X-Forwarded-For` – den wertet der Server nur aus, wenn die Verbindung von einer
eingetragenen Proxy-Adresse kommt:

    TRUST_PROXY=192.168.178.218

- Mehrere Proxys oder Netze durch Komma trennen: `TRUST_PROXY=192.168.178.218,10.0.0.0/8`.
- Docker reicht bei veröffentlichtem Port normalerweise die echte Adresse des Proxys durch. Läuft Docker ohne
  iptables-Weiterleitung (z. B. rootless oder `userland-proxy` für IPv6), sieht der Container stattdessen das Gateway
  der Docker-Brücke (meist `172.17.0.1` bis `172.31.0.1`). Dann steht im Server-Protokoll einmal „X-Forwarded-For von
  … ignoriert“, und der Admin-Bereich „Betrieb“ zeigt unter „Reverse-Proxy“ die zuletzt gesehene Gegenstelle. Diese
  Adresse zusätzlich eintragen – aber nur, wenn der Port wie unten per Firewall auf den Proxy beschränkt ist.
- Port 8081 sollte nur der Proxy erreichen: Läuft der Proxy auf demselben Rechner, `SIGNATUR_BIND=127.0.0.1`. Läuft er
  auf einem anderen Gerät im Heimnetz, den Port per Firewall auf dessen Adresse beschränken, z. B. mit ufw:
  `sudo ufw allow from 192.168.178.218 to any port 8081 proto tcp` und `sudo ufw deny 8081/tcp`. (Docker umgeht ufw bei
  veröffentlichten Ports; zuverlässig ist eine Regel in der Kette `DOCKER-USER`:
  `sudo iptables -I DOCKER-USER -p tcp --dport 8081 ! -s 192.168.178.218 -j DROP`.)
- `TRUST_PROXY=1` (bisheriger Standard) vertraut jeder Gegenstelle und schreibt beim Start eine Warnung ins Protokoll.

### Härtung des Containers

`docker-compose.yml` begrenzt Speicher (512 MB), CPU und Prozesse, nimmt alle Linux-Rechte bis auf die zum Übergeben von
`/data` weg (der Dienst startet als root, übergibt `/data` dem Benutzer 1000 und gibt root sofort ab), verbietet neue
Rechte und läuft mit schreibgeschütztem Dateisystem (nur `/data` und `/tmp` beschreibbar). Neue Dateien legt der Dienst
nur für sich lesbar an (umask 077).

**Image festnageln:** Standard ist `node:22-alpine`. Wer genau ein geprüftes Basis-Image will, ermittelt den Digest mit
`docker buildx imagetools inspect node:22-alpine` und setzt in `.env` z. B.
`NODE_IMAGE=node:22-alpine@sha256:<digest>`. Updates des Basis-Images kommen dann erst, wenn der Digest geändert wird.

### Auto-Deploy (scripts/auto-deploy.sh)

Läuft per cron alle 5 Minuten und baut neu, sobald auf `origin/main` eine neue Version liegt. Abhängigkeiten werden ohne
Installationsskripte installiert (`npm ci --ignore-scripts`). Optional prüft es die Herkunft: mit `DEPLOY_VERIFY=1`
(in `.env`) wird nur ein Stand übernommen, dessen Commit mit einem vertrauten Schlüssel signiert ist
(`git verify-commit origin/main`). Dazu vorher den öffentlichen Schlüssel einrichten (GPG: `gpg --import`, SSH:
`git config gpg.ssh.allowedSignersFile …`) und die Release-Commits signieren. Standard: aus.

### Überwachung und Wächter einrichten

Der Server prüft alle 10 Minuten Mailversand, den Lauf der Partie-Fristen, die Datenbankgröße und das Alter der
Sicherung (Grenze 36 h). Probleme stehen im Admin-Bereich unter „Betrieb → Überwachung“ und gehen per Mail an
`ADMIN_EMAIL` (je Problem beim Auftreten, solange es besteht höchstens alle 12 Stunden). Fehler aus der App stehen
unter „Fehler“.

Ist der Server selbst aus, hilft der Wächter `scripts/waechter.sh` auf dem Pi: er prüft `/healthz`, startet bei Ausfall
den Container neu und meldet den Ausfall. Einrichten (als der Benutzer, dem `~/signatur` gehört):

    chmod +x ~/signatur/scripts/waechter.sh
    crontab -e
    # Zeile ergänzen:
    */5 * * * * ~/signatur/scripts/waechter.sh

Gemeldet wird per `curl` an einen SMTP-Server, wenn in `.env` `WAECHTER_SMTP_URL` (z. B.
`smtps://smtp.example.org:465`) und `WAECHTER_SMTP_USER`/`WAECHTER_SMTP_PASS`/`WAECHTER_FROM` stehen, sonst per
`sendmail`, falls installiert. Geht beides nicht, steht der Ausfall in `data/waechter.log`; der Server meldet neue
Einträge daraus nach dem nächsten Start (Admin „Betrieb“ und Mail an `ADMIN_EMAIL`). Testen:
`SIGNATUR_PORT=1 ~/signatur/scripts/waechter.sh; cat ~/signatur/data/waechter.log` (startet dabei den Container neu).

## Datenschutz

- **Ohne Konto** bleibt der Spielstand nur im Browser (localStorage).
- **Mit Konto** (freiwillig, Einladungscode): E-Mail, Kapitänsname, eingereichte Fahrten, Freundschaften und der
  abgeglichene Spielstand (laufende Fahrt, Feldzug, Ergebnisse/Auszeichnungen, Einstellungen; je Eintrag mit
  Zeitstempel und zufälliger Geräte-Kennung samt Gerätename wie „Firefox auf Android“). „Konto löschen“ entfernt alles.
- **Spieldaten für die Balance** (standardmäßig an, in den Einstellungen abschaltbar, Hinweis beim ersten Start): je
  beendeter oder abgebrochener Fahrt Version, Regelversion, Modus, Schiff, Stufe, Mission, Schauplatz, Ergebnis, Züge,
  abgebrochen, höchste Kette, Punkte und der Tag. Ohne Konto-ID, ohne Cookies, ohne IP-Adresse (die Ratenbegrenzung je
  IP lebt nur im Arbeitsspeicher), ohne Befehle und ohne Startwert. Auswertung im Admin-Bereich unter „Statistik“.
  Aufbewahrung 180 Tage.
- **Fehlerberichte** (0.8.1): stürzt die App ab, geht ein Bericht ohne Personenbezug an den Server – Version,
  Bildschirm, gekürzter Fehlertext, Programmstelle ohne Adressen, Abfragen und Startwerte, Gerätetyp grob (Handy,
  Tablet, PC). Ohne Konto, ohne Cookies, ohne IP-Adresse. Aufbewahrung 90 Tage.
