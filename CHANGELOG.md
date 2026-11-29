# Änderungen

Ablauf vor jedem Release: Version in `package.json` erhöhen, Eintrag hier, dann `npm run anleitung` (Anleitung als PDF
neu erzeugen und mit einchecken – `npm test` prüft, dass sie zur Version passt).

## Unveröffentlicht
- Ausführliche Anleitung als PDF (im Menü und auf der Startseite verlinkt, offline verfügbar), automatisch aus Regeln und
  Bildschirmfotos des Spiels erzeugt (`npm run anleitung`)

## 0.5.1 (29.11.2026)
- Fahrt ohne Seiten-Scrollen auf Handy, Tablet und PC; Karte am Handy etwa zwei Drittel des Bildschirms
- Lageband mit Kette und wichtigster Warnung über der Karte, Auftrag als Plakette, Rückmeldung als kurze Einblendung
- Schlanke Leiste unten; Details-Blatt schließt mit ✕, Wischen oder Antippen der Karte; Hinweise nur in den ersten Fahrten
- PC: drei Spalten (Lage, Karte, Befehle), Tastenkürzel, Mausrad-Zoom, Kurzinfo beim Überfahren
- Lagebrief, Ausrüstung, Nachbesprechung, Start und Auszeichnungen am PC mehrspaltig

## 0.5.0 (29.11.2026)
- Server im Container (Node 22, SQLite im Volume ./data, tägliche Sicherung) ersetzt nginx
- Konto: Registrierung mit Einladungscode, Bestätigungsmail, Passwort vergessen, Konto löschen; Solo bleibt ohne Konto
- Bestenliste: Tagesfahrt (erster Versuch), Woche, ewig, Freunde; Server spielt jede Fahrt nach; Fahrten ansehen (eigene Sicht und Gegnersicht)
- E-Mails im Funkspruch-Stil (Bestätigung, Passwort, Wochenrückblick, Testmail), Abmelden mit einem Klick; Push vorbereitet
- Admin-Bereich: Spieler, Einladungscodes, Mailserver mit Testmail und Protokoll, Bestenliste, Sicherungen

## 0.4.4 (29.11.2026)
- Details-Blatt lässt sich oben mit „Ausblenden ✕“ und unten mit „Ausblenden ▾“ wieder schließen

## 0.4.3 (29.11.2026)
- Neue Spielmarken: Silhouetten aller Einheiten von oben auf Papiermarken (Gegner rot, Neutrale grau, Eigene grün)
- Vermutete Marken verwischt mit „?“, sichere klar; lebendig, wenn du ihre Aktivität kennst (Radar tastet, Sonar, Feuer, Fahrt, Flug, Überflug)
- Bildkarten der Einheiten: was sie erkennt, Reichweite, Waffe, was hilft – in Fahrt, Lagebrief und Nachbesprechung
- Eigene Schiffe als Draufsicht; U-Boot je nach Tiefe
- Geleit: Am Ziel wird keine Bewegung mehr angeboten (vorher „Befehl abgelehnt“)

## 0.4.2 (29.11.2026)
- Einstellungen zeigen die richtige Versionsnummer (aus der Projektversion statt 0.1.0)

## 0.4.1 (29.11.2026)
- iPhone: Seite lässt sich nicht mehr seitlich verschieben (kein Seitenzoom durch Doppeltippen oder kleine Eingabefelder)
- Feldzug-Länge auf der Startseite aus den Regeln (4–6 Fahrten)

## 0.4.0 (29.11.2026)
- Eigenes U-Boot spielbar: Tiefe, Batterie, Schnorcheln, Sprungschicht, Torpedos, Geräuschtäuschkörper, eigene Gegner (U-Jagd-Fregatte, Hubschrauber, Sonarbojen/Magnetsensor, Horchkette)
- Fünf Schauplätze (Sund, Fjord, Inselkette, Küste, Offene See) mit Kartengrößen bis 13×17
- Neue Missionen: Lauschposten, Geleit, Minenlücke, Geleitzug abfangen, Sperrlinie, Treffpunkt, Abschütteln
- Offene See: Wetterfronten, Schifffahrtsweg mit Frachtern, Satelliten-Überflugplan, gegnerischer Verband, Funkpeilung
- Klügere Gegner (suchen den vermuteten Ort ab); Gegnerseite austauschbar für späteren Mehrspieler
- Tagesfahrt, Feldzug mit Werft, Auszeichnungen und Statistik
- Zahlen per Simulation abgestimmt (REGELN.md 11.3, 11.4); alte Spielstände werden verworfen

## 0.3.0 (29.11.2026)
- Neue Fahrtansicht: Karte oben, feste Aktionsleiste unten, Details als ausklappbares Blatt
- Kette des Gegners dauerhaft sichtbar (nur Spielerwissen), Warnstufen mit „Was hilft jetzt?“
- Rückmeldung nach jedem Zug, Risiko-Vorschau gering/mittel/hoch
- Lebendige Seekarte: Küste, Tiefen, Wellen, Nacht, Dunst; Zoom und Verschieben am Handy, Symbole mit Legende
- Animationen (Fahrt, Radar, Peilungen, Anflug, Abwehr, Treffer), Ton und Vibration (abschaltbar)
- Eigene Schiffsansichten mit Schadensbild, geführte Einführung

## 0.2.0 (29.11.2026)
- Ausrüstung vor dem Auslaufen (10 Punkte), Lagebrief mit absichtlichen Fehlern je Schwierigkeit
- Wetter und Tag/Nacht mit unsicherer Vorhersage
- Neue Bedrohungen: Schnellboot, Küstenfischer (Fehlmeldungen), Minen; Bordgeschütz
- Nachbesprechung aus Gegnersicht, Zug für Zug
- Zahlen per Simulation abgestimmt (REGELN.md 11.2)
- Automatisches Ausliefern auf den Pi (scripts/auto-deploy.sh), /version

## 0.1.0 (29.11.2026)
- Stufe 1: Regelkern, Simulation, Mission Durchbruch, Korvette und Fregatte
