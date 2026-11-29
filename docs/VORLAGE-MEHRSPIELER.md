# Vorlage: Mehrspieler als Briefwechsel

**Status: FREIGEGEBEN** (29.11.2026), alle Empfehlungen. Umsetzung nach 0.4.0. Vom Nutzer gewünscht: Möglichkeiten 1–4,
alle als **Briefwechsel** (jeder zieht, wann er Zeit hat), **alles im Docker-Container**. Baut auf 0.4.0 auf
(Missionen, Schauplätze, U-Boot, austauschbare Gegnerseite `decideEnemy(enemyView, state)`).

## 1. Grundsätze

- **Der Server rechnet.** Die Regeln laufen als reine Funktionen auf dem Server; jeder Spieler bekommt nur seine
  eigene Sicht. Schummeln über die Entwicklertools ist damit ausgeschlossen.
- **Konto (geändert 29.11.2026, ersetzt „ohne Konto“):** Registrierung mit **E-Mail + Passwort** und
  **Bestätigungsmail**, nur mit **Einladungscode** (Codes verwaltet der Admin, je Code begrenzte Anzahl). Frei wählbarer
  **Kapitänsname** (eindeutig). Passwort vergessen per Mail. Passwörter nur als starker Hash (scrypt/argon2),
  Anmeldung per sicherem Sitzungs-Cookie. **Solo bleibt ohne Konto** und offline spielbar; ein Konto braucht man nur
  für Bestenliste und Mehrspieler. Lokale Solo-Ergebnisse/Auszeichnungen lassen sich beim ersten Anmelden ins Konto
  übernehmen.
- **Einladen per Link oder Code** (6 Zeichen), gültig 7 Tage.
- **Gleichzeitige Züge:** Beide Seiten geben ihre Befehle ab; der Zug wird ausgewertet, sobald beide abgegeben
  haben. Niemand muss auf den anderen warten, um zu planen.
- Solo bleibt offline spielbar wie heute. Mehrspieler braucht Netz.

## 2. Möglichkeit 1: Bestenliste und Fahrt-Vergleich

- Nach einer **Tagesfahrt** oder einer Fahrt mit festem Startwert kann man das Ergebnis einreichen. Eingereicht
  wird nicht die Punktzahl, sondern **Startwert + alle Befehle**; der Server spielt die Fahrt nach und wertet selbst.
- Bestenlisten: **Tagesfahrt heute**, **Woche**, **ewige Liste je Mission/Schiff/Stufe**; Freundesliste
  (wer einmal gemeinsam gespielt oder einen Code geteilt hat).
- **Fahrt ansehen:** Jede eingereichte Fahrt lässt sich als Wiederholung ansehen – aus eigener Sicht und aus
  Gegnersicht (wie die Nachbesprechung).
- Pro Tag zählt für die Tagesliste der **erste** Versuch (Fairness); weitere Versuche nur für „Bestwert“.

## 3. Möglichkeit 2: Jäger gegen Gejagten

Ein Spieler fährt das Schiff (**Gejagter**), der andere führt die Küste (**Jäger**).

### 3.1 Aufstellung (Jäger, vor Zug 1)

Aufstellungspunkte je Schwierigkeit: **Leicht 10 · Normal 14 · Schwer 18**.

| Mittel | Punkte | Platz |
|---|---|---|
| Küstenradar | 2 | Land mit Sicht aufs Wasser |
| Peilstation | 1 | Land |
| Küstenfischer | 1 | Wasser, treibt |
| Seefernaufklärer | 3 | startet ab Zug 3 vom Kartenrand |
| Schnellboot | 3 | Wasser |
| Flugkörperbatterie | 4 | Land, verdeckt |
| U-Boot | 4 | Tiefwasser |
| Minenfeld (bis 3 Felder) | 2 | Flachwasser |
| Horchkette | 2 | Meeresboden, 4 Felder in Linie |

- Höchstens 2 gleiche Mittel. Mindestabstand 3 Hex zum Startfeld des Gejagten.
- Der **Lagebrief** des Gejagten wird aus der echten Aufstellung erzeugt, mit Fehlern wie im Solo
  (Normal 1, Schwer 2).
- Der Gejagte wählt Schiff und Ausrüstung **nach** dem Lagebrief, **ohne** die Aufstellung zu kennen.

### 3.2 Jeder Zug des Jägers

- **3 Befehlspunkte** pro Zug:

| Befehl | Kosten |
|---|---|
| Sensor senden / schweigen (Radar, aktives Sonar) – ein schweigender Sensor findet nichts, kann aber auch nicht gepeilt werden | 0 |
| Schnellboot oder U-Boot bewegen | 1 |
| Aufklärer-Kurs festlegen | 1 |
| Feuerbefehl (nur bei Kette ≥ 4 der jeweiligen Seite; Salve auf den **vermuteten** Ort) | 1 |
| Störung durch eigene Täuschung (Scheinmeldung, die beim Gejagten als abgefangene Meldung ankommt) | 2 |

- Der Jäger sieht **seine** Kette, seine Kontakte (mit Fehlmeldungen) und den vermuteten Ort – nie den wahren.
- Schießen auf eine Fehlmeldung verbraucht die Salve.

### 3.3 Sieg und Wertung

- Gejagter gewinnt, wenn er das Missionsziel erreicht; Jäger gewinnt bei Versenkung oder Zeitablauf.
- Punkte für beide (Bestenliste „Jäger“ und „Gejagter“ getrennt): Jäger erhält Punkte für Treffer, frühe Kette und
  gesparte Aufstellungspunkte; Abzug für verschossene Salven ins Leere.
- **Revanche** mit getauschten Rollen per Knopfdruck.

## 4. Möglichkeit 3: U-Boot gegen U-Jäger

Variante von 3 mit eigenem Aufstellungskatalog:

| Mittel des Jägers | Punkte |
|---|---|
| U-Jagd-Fregatte (bewegt sich, passives/aktives Sonar, Wasserbomben/Torpedo) | 5 |
| U-Jagd-Hubschrauber (Tauchsonar, springt bis 4 Hex, Leichttorpedo) | 4 |
| Seefernaufklärer mit Sonarbojen und Magnetsensor | 3 |
| Horchkette | 2 |
| Minenfeld | 2 |
| Küstenradar (nur gegen Aufgetaucht/Mast) | 2 |

- Aktives Sonar findet unabhängig von der Akustik, **verrät aber die Fregatte** dem U-Boot (Peilung und Entfernung).
- Mission für das U-Boot: Durchbruch getaucht oder Lauschposten. Aufstellungspunkte wie 3.1.

## 5. Möglichkeit 4: Gemeinsam gegen die KI

- Zwei Spieler, je ein eigenes Schiff, gegen die KI-Küste. Missionen: **Geleit** (einer fährt den Geleitschutz,
  einer den Versorger oder ein U-Boot als Vorpostenjäger) und **Durchbruch zu zweit**.
- **Datenlink:** an = gemeinsames Lagebild (Kontakte, Peilungen, Ketten), aber **Abstrahlung +1 für beide**; aus =
  jeder sieht nur seins. Nachrichten zwischen den Spielern: kurze Vorlagen („Gehe still“, „Störe Radar 030“,
  „Brauche Fla-Schutz“) plus Freitext (200 Zeichen).
- **Flugabwehr-Schirm:** Liegen beide höchstens 2 Hex auseinander, kann der Geleitschutz Fla-FK auch für den
  Partner einsetzen.
- Gewertet wird gemeinsam; beide müssen das Ziel erreichen (Geleit) bzw. mindestens einer (Durchbruch zu zweit,
  halbe Wertung).

## 6. Briefwechsel: Fristen und Benachrichtigung

- **Zugfrist** beim Anlegen wählbar: 1 h · 12 h · **24 h (Standard)** · 72 h.
- Läuft die Frist ab: Der Zug wird für den Säumigen **automatisch** gegeben – Gejagter: gleiche Haltung, keine
  Bewegung; Jäger/Partner: die KI entscheidet. Nach **3 verpassten Zügen** gilt die Partie als aufgegeben.
- **„Du bist dran“** als Web-Push-Benachrichtigung (aufs Handy, auch bei geschlossenem Spiel, wenn das Spiel zum
  Home-Bildschirm hinzugefügt wurde) und als Liste **„Meine Partien“** im Spiel. Erinnerung 2 h vor Fristende.
- Höchstens **10 laufende Partien** pro Spieler.

## 6a. Konto-Einstellungen und E-Mail-Benachrichtigung

- Je Spieler einstellbar: **E-Mail bei „Du bist dran“**, **Erinnerung vor Fristende**, **Partie beendet / Ergebnis**,
  **Einladung erhalten**, **Wochenrückblick** (Tagesfahrt-Platzierung, neue Auszeichnungen); Push und E-Mail getrennt
  schaltbar. Abmelden aus jeder Mail mit einem Klick (Link ohne Anmeldung).
- **Stimmungsvolle E-Mails:** gestaltet wie ein Funkspruch bzw. Lagemeldung im Stil des Spiels (Papier, Marinetinte,
  Siegelrot), z. B. Betreff „FUNKSPRUCH · Zug 7 · Ihr Befehl wird erwartet“; Kopf mit Zeitgruppe, Schiff, Schauplatz;
  kurzer Lagetext aus **eigener** Sicht (nie Gegnerwissen verraten), großer Knopf „Zum Befehl“. Immer auch als
  Textfassung. Keine externen Bilder/Tracker; Bilder eingebettet oder reines HTML/CSS.

## 6b. Admin-Bereich

- Erster Admin über Umgebungsvariable `ADMIN_EMAIL` (bekommt beim Registrieren Adminrechte).
- **Spieler:** Liste, suchen, sperren/entsperren, Kapitänsname ändern, Passwort-Rücksetzung auslösen, löschen.
- **Einladungscodes:** anlegen (Anzahl, Ablauf), sehen wer welchen genutzt hat, sperren.
- **E-Mail:** SMTP-Server, Port, Verschlüsselung, Benutzer, Passwort (verschlüsselt gespeichert mit `APP_SECRET`),
  Absender; **Testmail**-Knopf; Versandprotokoll (letzte 200, Fehler sichtbar).
- **Partien und Bestenlisten:** laufende Partien sehen, abbrechen; Einträge der Bestenliste entfernen.
- **Betrieb:** Version, Datenbankgröße, letzte Sicherung, Sicherung jetzt auslösen.

## 7. Technik (alles im Docker-Container)

- Ein Container `signatur`: **Node 22** mit **Fastify** liefert die Spieldateien und die Schnittstelle aus
  (nginx entfällt). Datenbank **SQLite** in einem Volume `./data` (Partien, Züge, Spieler, Bestenlisten,
  Push-Abos). Kein Postgres, kein zweiter Dienst.
- **Web-Push-Schlüssel (VAPID)** werden beim ersten Start erzeugt und im Volume abgelegt.
- **Sicherung:** täglich eine Kopie der Datenbank im Volume (7 Tage aufbewahrt).
- Schutz: Größen- und Ratenbegrenzung, alle Eingaben werden geprüft, Schlüssel nur gehasht gespeichert,
  Inhalte von Mitspielern (Namen, Freitext) werden nur als Text angezeigt.
- **Regelversionen:** Jede Partie speichert die Regelversion. Ein Update mit geänderten Regeln lässt laufende
  Partien unter der neuen Version weiterlaufen, wenn die Simulation sie nicht verändert; sonst werden sie
  **ohne Wertung beendet** und die Spieler benachrichtigt.
- Port bleibt **8081**, Adresse https://signatur.metaluna9.i234.me, automatisches Ausliefern wie bisher.

## 8. Umsetzungsstufen

1. **0.5.0** Server im Container, Konto (Registrierung mit Einladungscode, Bestätigungsmail), Admin-Bereich, E-Mail-Einstellungen und stimmungsvolle Mails, Bestenliste und Fahrt-Vergleich (1).
2. **0.6.0** Briefwechsel-Gerüst (Partien, Einladungen, Fristen, Push), Jäger gegen Gejagten (2).
3. **0.7.0** U-Boot gegen U-Jäger (3) und Gemeinsam (4).

## 9. Entscheidungen (29.11.2026)

1. Aufstellungspunkte 10/14/18 und Katalog wie oben: **freigegeben** (Startwerte).
2. Jäger mit 3 Befehlspunkten pro Zug, **mit** Scheinmeldung: **freigegeben**.
3. Fristen 1 h / 12 h / 24 h / 72 h, Standard 24 h, Aufgabe nach 3 verpassten Zügen: **freigegeben**.
4. Tagesliste zählt nur den **ersten Versuch**.
5. Partner dürfen **Vorlagen und Freitext** (200 Zeichen) schicken.
6. Konto mit E-Mail + Passwort und Bestätigungsmail, nur mit Einladungscode; Solo bleibt ohne Konto; SMTP im Admin-Bereich (29.11.2026).
