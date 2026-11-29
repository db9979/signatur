# Signatur

Rundenbasiertes Browserspiel über Schiffssignaturen: Ein Kriegsschiff muss durch feindliches Küstenwasser,
ohne gefunden zu werden – und wenn doch, die Kette vom Entdecken bis zum Treffer unterbrechen.
Handy zuerst, offline spielbar (PWA), eigenständig auslieferbar.

- `docs/REGELN.md` – Regelwerk, Simulationsergebnisse und Entscheidungen
- `packages/signatur-core` – Spielregeln als reine Funktionen (keine Fremdpakete), Tests, Simulation
- `apps/signatur` – Oberfläche (Vite, React, Tailwind, SVG-Karte)

## Entwickeln

    npm install
    npm test          # Regeltests
    npm run sim       # Simulation der drei Spielweisen
    npm run dev       # Spiel lokal
    npm run e2e       # Durchspieltest (Playwright)

## Ausliefern

    docker compose up -d --build

Läuft auf Port 8081 (nginx, statische Dateien). Adresse: https://signatur.metaluna9.i234.me
