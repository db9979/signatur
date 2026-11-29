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

## Ausliefern

    docker compose up -d --build

Ein Container (Node 22) auf Port 8081, Daten im Volume `./data` (Datenbank, tägliche Sicherungen für 7 Tage,
VAPID-Schlüssel). Einstellungen in `.env` neben dem Repo (Vorlage `.env.example`): `APP_SECRET` (ohne ihn kein
Mailversand), `ADMIN_EMAIL` (erste Registrierung damit wird Admin), `PUBLIC_URL`. SMTP richtet der Admin im Spiel ein.
Solo bleibt ohne Konto und offline spielbar. Adresse: https://signatur.metaluna9.i234.me

## Datenschutz

- **Ohne Konto** bleibt der Spielstand nur im Browser (localStorage).
- **Mit Konto** (freiwillig, Einladungscode): E-Mail, Kapitänsname, eingereichte Fahrten, Freundschaften und der
  abgeglichene Spielstand (laufende Fahrt, Feldzug, Ergebnisse/Auszeichnungen, Einstellungen; je Eintrag mit
  Zeitstempel und zufälliger Geräte-Kennung samt Gerätename wie „Firefox auf Android“). „Konto löschen“ entfernt alles.
- **Spieldaten für die Balance** (standardmäßig an, in den Einstellungen abschaltbar, Hinweis beim ersten Start): je
  beendeter oder abgebrochener Fahrt Version, Regelversion, Modus, Schiff, Stufe, Mission, Schauplatz, Ergebnis, Züge,
  abgebrochen, höchste Kette, Punkte und der Tag. Ohne Konto-ID, ohne Cookies, ohne IP-Adresse (die Ratenbegrenzung je
  IP lebt nur im Arbeitsspeicher), ohne Befehle und ohne Startwert. Auswertung im Admin-Bereich unter „Statistik“.
