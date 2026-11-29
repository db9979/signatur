# Prüfung 0.5.1: Spieltester und UX-Experte – Maßnahmenliste

Stand 29.11.2026. Grundlage: Spieltest (Befunde B1–B23, Bilder `.screens/review-tester/`) und UX-Prüfung
(Befunde N/S/L/F/P/D/W/M/K/C, Bilder `.screens/review-ux/`). Stil „Seekarte und Papier“ bleibt.
Spalte „Wo“: **Kern** = packages/signatur-core (Agent kern-060), **UI** = apps/signatur (Agent ui-060).

## A. Fairness und Spielgefühl (höchste Wirkung)

| # | Maßnahme | Quelle | Wo |
|---|---|---|---|
| A1 | Tödlichen Treffer abspielen, danach „Versenkt durch: …, Zug n (Kette …)“ oben in der Nachbesprechung | B1 | Kern + UI |
| A2 | Minen fair: nur in gekennzeichnetem Flachwasser, nach erstem Treffer „Minen vermutet“ auf Nachbarfeldern, keine verschwiegenen Minenfelder auf Normal, Schaden prüfen; „Rumpf −?“ beheben | B2, B3 | Kern + UI |
| A3 | Haltungs-Balance: leise wird belohnt (Äußerste nicht besser als Marsch, Schleich lohnt), Leicht mit 1–2 Gefahrenmomenten | B4 | Kern |
| A4 | Ehrliche Lage: „keine Hinweise – heißt nicht sicher“ statt „ruhig“; Kettensprünge erklären; bloßes Tasten grau, Gelb erst bei Kontakt/Meldung | B5, B6 | Kern + UI |
| A5 | U-Boot-Batterie: Warnung ab ≤ 6, Schnorcheln direkt neben der Tiefe, Ausführen bei leerer Batterie mit Grund gesperrt, Kopfzeile beschriftet | B10 | UI |
| A6 | Rückmeldung nach dem Zug erst nach der Animation, einzeilig unter dem Lageband, Antippen = Volltext, klappt ein; wichtigste zuerst | F2, B8 | UI |
| A7 | Karte frei: Auftragsplakette ins Lageband (rechts), „?“ ins Menü, Kamera hält das Schiff im mittleren Drittel | F1, B17 | UI |
| A8 | Ohne Ziel: Hauptknopf „Liegen bleiben“ in Nebenfarbe, blau erst nach Zielwahl | B16 | UI |

## B. Navigation und Sicherheit

| # | Maßnahme | Quelle | Wo |
|---|---|---|---|
| B1 | Browser-/Android-Zurück: History je Bildschirm, offene Tafel/Blatt zuerst schließen, in der Fahrt „Fahrt bleibt gespeichert – zum Start?“; Neuladen führt in die laufende Fahrt | N1, B23 | UI |
| B2 | „Fahrt abbrechen“ und neue Fahrt über laufender Fahrt nur mit Rückfrage | M1, M2 | UI |
| B3 | ☰ als echtes Menü: Start · Bestenliste · Auszeichnungen · Konto / Einstellungen / Hilfe (Einführung, Kurzanleitung, Tastenkürzel, Anleitung PDF) / abgesetzt: Fahrt abbrechen; Logo 44 px | N2, B23 | UI |
| B4 | Einheitliche Rückwege „◀ Elternseite“ oben links; Fuß nur Vorwärts (primär rechts); „Zum Start“ nach jeder Nachbesprechung | N3, D3 | UI |
| B5 | Bestenliste nach Einreichen: passende Liste mit Filtern, eigener Eintrag hervorgehoben; Reiter/Filter beim Zurück behalten; leerer Zustand erklärt | N4, B12, K4 | UI |

## C. Bedienung in der Fahrt

| # | Maßnahme | Quelle | Wo |
|---|---|---|---|
| C1 | Befehlsspalte am PC/Tablet nur Befehle in Reihenfolge Fahrt → Abstrahlung/Tiefe → Maßnahmen → Bezugspeilung, Risiko als Kurzzeile über Ausführen, Signaturbalken aufklappbar | P1 | UI |
| C2 | Handy-Blatt mit Reitern „Maßnahmen | Signatur & Risiko | Legende“, Maßnahmen-Knopf öffnet Reiter Maßnahmen, höchstens 50 % Höhe; Legende als Knopf auf der Karte | F3, B23 | UI |
| C3 | Tastatur: Ziel mit Pfeiltasten + Leertaste, M/B/L, Tab-Reihenfolge Befehle vor Legende, Sprunglink; Fokus bei Bildschirm- und Dialogwechsel, Fokusfalle, Fokusring in der Kopfzeile sichtbar; `<main>`, Seitentitel | P2, P3, N5, M3, C3 | UI |
| C4 | Einführung neben dem erklärten Element (Handy: Leiste über der Aktionsleiste), Schritt „Haltung“ verbindlich | F6, B9 | UI |
| C5 | „Was hilft jetzt?“: Haken erst, wenn alles erfüllt; kein Geschütz-Vorschlag gegen Frachter | B20, B21 | UI |
| C6 | Texte: „umrandet markiert“ statt „hell markiert“; Schließen überall „Schließen ✕“; Tastatur-Hinweise nur bei Maus/Tastatur | F4, F5, F7 | UI |
| C7 | Kette in schmaler Spalte: 5 Segmente + aktuelle Stufe ausgeschrieben; Peillinien am Kartenrand abschneiden; Nacht auf See heller, Flugkörper/Ziele mit hellem Rand | P4, D1, B18, B19 | UI |

## D. Einheitlichkeit und Lesbarkeit

| # | Maßnahme | Quelle | Wo |
|---|---|---|---|
| D1 | Zwei Auswahlstile (Einzelwahl: Rahmen + ●; Schalter), navy gefüllt nur für Aktionen, eine Primäraktion je Bereich | S1, S3, M4 | UI |
| D2 | Startseite: Freie Fahrt zugeklappt mit Zusammenfassung und Knopf, nummerierte Gruppen am PC, „Letzte Nachbesprechung“ sekundär | S2, S4, B23 | UI |
| D3 | Glossar: ein Name je Sache (Schnellboot, Seefernaufklärer, Handelsschiff, „Gegner (Küste)“, Peilung/Radar/ESM klar getrennt) | B7 | Kern + UI |
| D4 | Kontrast: Etiketten auf dunklem Messing (≥ 4,5:1), „Anflug“ dunkel, „genutzt von“ volles ink2, Schrift ≥ 12 px, Ziele ≥ 44 px (Legende, Regler, Marken, Ausklapper) | C1, C2, C4, L1, D2 | UI |
| D5 | Lagebrief/Auftrag ohne Koordinaten, Texte je Schiffsklasse, Legende vollständig | B11 | Kern + UI |

## E. Nachbesprechung, Feldzug, Konto

| # | Maßnahme | Quelle | Wo |
|---|---|---|---|
| E1 | Ränge und Texte nach Ausgang („Zu spät“, versenkt ≠ „Schatten“, Minen in „verraten“), Einzahl/Mehrzahl, Rang nur bei Erfolg | B13, D4 | Kern + UI |
| E2 | Auszeichnungen gestuft, Einführung zählt nicht, „Spürnase“ nur bei eigener Sichtung | B14 | Kern |
| E3 | Werft: Vorschau „Nächste Fahrt … erwartet … empfohlen …“, „Frei an Bord n/10“, „Bestellung buchen“ / „Auslaufen · Fahrt 2/5“ als fester Fuß, Endwertung zentriert | B15, W1, W2 | UI |
| E4 | Ausrüstung: Hinweis bei ungenutzten Punkten | L2 | UI |
| E5 | Registrieren: Fehler am Feld, Fokus aufs erste Feld; „Passwort vergessen“ als Link; Konto-Reihenfolge Profil → Freunde → Benachrichtigungen → Zugang, nur verfügbare Schalter | K1–K3 | UI |
| E6 | Fahrt ansehen am Handy: Schrittleiste fest unten, Karte darüber | B22, D2 | UI |
