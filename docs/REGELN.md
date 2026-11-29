# Vorlage: Eigenständiges Spiel „Signatur“

**Status: FREIGEGEBEN** (29.11.2026) als Startwerte; Simulation darf Zahlen anpassen. Stufe 1 und Stufe 2 umgesetzt. Weg A vom Nutzer gewählt: eigenständiges
Einzelspieler-Browserspiel im TIDEFRONT-Repository. Thema: Signaturen und Verwundbarkeit eines Kriegsschiffs. Angeregt
durch ein Lehrspiel aus dem Schiffbau-Studium; **eigene Regeln, eigene Karte, eigene Namen und Zahlen, nichts
übernommen.** Alle Zahlen sind Startwerte und werden vor der Umsetzung per Simulation geprüft (Abschnitt 11).

## 1. Ziel und Spielgefühl

- Ein Schiff, eine Fahrt durch feindliches Küstenwasser, **12 Züge, 10–15 Minuten**, Handy zuerst.
- Gewonnen wird nicht durch Feuerkraft, sondern indem man **nicht gefunden wird**, und wenn doch, indem man die
  **Kette vom Entdecken bis zum Treffer** unterbricht.
- Jede Entscheidung ist eine Abwägung: schnell ist laut, Radar an ist sichtbar, Radar aus ist blind.
- Nach der Fahrt zeigt die **Nachbesprechung**, wie der Gegner das Schiff gesehen hat. Das ist der Lerneffekt.

## 2. Die Karte

- Erfundener Sund („Kalvarsund“), Hexraster **13 × 9**, Start im Süden, Ausgang im Norden (Mission 1).
- Feldarten: **Tiefwasser**, **Flachwasser** (U-Boote meiden es, Minen möglich), **Engstelle**, **Land** (nicht
  befahrbar, verdeckt Sicht und Radar dahinter = Abschattung).
- Jede Fahrt erzeugt aus einem **Startwert (Seed)** Küstenverlauf-Variante, Bedrohungen und Wetter. Gleicher Seed =
  gleiche Fahrt.

## 3. Das Schiff

### 3.1 Schiffsklassen (v1: Korvette und Fregatte)

| Klasse | Rumpf | Kommando­punkte/Zug | Höchstfahrt | Radar | IR | Akustik | Magnetik | Sicht | Abstrahlung* |
|---|---|---|---|---|---|---|---|---|---|
| Korvette | 6 | 3 | 3 Hex | 3 | 3 | 3 | 3 | 2 | – |
| Fregatte | 8 | 3 | 3 Hex | 4 | 3 | 2 | 3 | 3 | – |
| Zerstörer (später) | 10 | 4 | 3 Hex | 5 | 4 | 2 | 4 | 4 | – |
| Versorger (später, Geleit) | 7 | – | 2 Hex | 5 | 3 | 4 | 4 | 5 | – |

Signaturen auf einer Skala **1 (kaum zu finden) bis 6 (leuchtet)**. *Abstrahlung hängt allein von der Haltung ab.

### 3.2 Haltung (jeden Zug wählbar)

| Einstellung | Wirkung | Kosten |
|---|---|---|
| **Fahrt** Schleich (1 Hex) | Akustik −1, IR −1 | – |
| Fahrt Marsch (2 Hex) | – | – |
| Fahrt Äußerste (3 Hex) | Akustik +2, IR +1, Sicht +1 (Bugwelle) | – |
| **Abstrahlung** Frei | Abstrahlung 5 (Sim Stufe 2: 6); eigenes Radar sieht Überwasser bis 4 Hex | – |
| Abstrahlung Begrenzt | Abstrahlung 3; Navigationsradar 1 Hex | – |
| Abstrahlung Still | Abstrahlung 1; nur passiv (Peilungen) | – |
| **Lage zur Bedrohung** Bug | Radar −2 gegenüber der gewählten Peilung | – |
| Lage Breitseite | Radar +1 | – |
| **IR-Unterdrückung** | IR −1 | 1 KP |
| **Entmagnetisierung** | Magnetik −2 (nur mit Ausrüstung) | 1 KP |
| **Abdunkeln** | Sicht −1 nachts, sonst wirkungslos | – |

Die Lage wird durch den Kurs bestimmt: Der Spieler wählt eine Bezugspeilung, das Spiel zeigt, welche Lage sich ergibt.

### 3.3 Signaturleiste

Immer sichtbar: sechs Balken mit Grundwert, aktuellem Wert und Wetteraufschlag. Unter jedem Balken die Sensoren,
die diese Signatur nutzen (Radar ← Küstenradar, Seefernaufklärer; Akustik ← U-Boot, Minen; …).

## 4. Umwelt

| Lage | Wirkung |
|---|---|
| Nacht | Sicht −2 für Gegner, eigene Sichtweite −1 |
| Dunst | Sicht −1, IR −1 |
| Seegang hoch | Radar −1 (Seegangsecho), Akustik −1 (Rauschen), Höchstfahrt 2 Hex |
| Überreichweite (Ducting) | Radarreichweiten +2 Hex, **für beide Seiten** |

Wetter wechselt höchstens zweimal pro Fahrt; eine Vorhersage mit Unsicherheit steht im Lagebrief.

## 5. Bedrohungen

| Bedrohung | Sensor (Signatur) | Reichweite | Ort | Waffe |
|---|---|---|---|---|
| Küstenradar | Radar | 5 Hex, Abschattung durch Land | fest | – (meldet) |
| Peilstation | Abstrahlung | 7 Hex, gibt nur Peilung | fest | – (meldet) |
| Seefernaufklärer | Radar, Sicht | 4 Hex | fliegt Streifen, ab Zug 3 | – (meldet) |
| Küstenfischer | Sicht | 2 Hex | treibt | – (meldet unzuverlässig) |
| Schnellboot | Sicht, Radar | 3 Hex | patrouilliert | Flugkörper kurz (4 Hex) |
| Flugkörperbatterie | – | – | versteckt an Land | Flugkörper (8 Hex), braucht Zielmeldung |
| U-Boot | Akustik | 3 Hex | Tiefwasser, langsam | Torpedo (2 Hex) |
| Minenfeld | Magnetik, Akustik | eigenes Feld | Flachwasser, verdeckt | Mine |

Was davon vorkommt, bestimmt die Schwierigkeit (Abschnitt 9). Der Spieler sieht Bedrohungen nur als
**Verdachtsmarke** („U-Boot?“, „Radar?“), bis er sie selbst erfasst oder eine Peilung bekommt.

## 6. Die Kette (Kern des Spiels)

Jede gegnerische Seite (nicht jeder Sensor einzeln) führt einen **Kettenstand 0–5** gegen das Schiff:

| Stand | Glied | Bedeutung | Anzeige beim Spieler |
|---|---|---|---|
| 0 | – | unbekannt | nichts |
| 1 | **Erfassen** | ein Sensor hat etwas | nur wenn eigene Peilung: „ESM: Radar auf 014 tastet“ |
| 2 | **Verfolgen** | Spur gehalten | „Radar auf 014 schaltet auf Verfolgung“ (GEFAHR) |
| 3 | **Melden** | Spur an Waffe übergeben | abgefangene Meldung (VORSICHT), nicht immer |
| 4 | **Zuweisen** | Waffe hat Feuerlösung | nur mit ESM: Feuerleitradar |
| 5 | **Wirkung** | Abschuss | „ANFLUG! 2 Flugkörper, Peilung 150“ |

### 6.1 Entdeckungswurf (jeder Zug, jeder Sensor in Reichweite)

**2W6 + Signatur − Entfernung (Hex) + Umwelt ≥ 10** → Sensor hat Kontakt.

- Kontakt in diesem Zug: Kette **+1** (höchstens bis 2 durch einen einzelnen Sensor; ab 3 braucht es eine Meldung
  an einen Schützen, Abschnitt 6.2).
- Kein Kontakt von irgendeinem Sensor: Kette **−1** (Spur reißt ab, verblasst).
- Seefernaufklärer und Küstenfischer melden immer; Küstenfischer mit 30 % Fehlmeldung (falsches Hex ±2).

### 6.2 Melden, Zuweisen, Wirkung

- Kette 2 → 3: automatisch, wenn ein Schütze (Batterie, Schnellboot) im Spiel ist. Meldungen tragen den **Ort zum
  Zeitpunkt der Meldung**.
- Kette 3 → 4: der Schütze braucht das Schiff in Waffenreichweite **und** eine Meldung, die höchstens 1 Zug alt ist.
- Kette 4 → 5: Abschuss im nächsten Zug, wenn die Spur noch steht.
- **Haken schlagen:** Wer im Zug nach einer Meldung mindestens 2 Hex mit Kursänderung ≥ 120° fährt, macht die Meldung
  ungültig (Kette fällt auf 2).

### 6.3 Eingriffe des Spielers (jedes Glied lässt sich brechen)

| Glied | Gegenmittel | Kosten |
|---|---|---|
| Erfassen | Haltung, Abschattung hinter Land, Wetter nutzen | Zeit |
| Verfolgen | **Störsender**: Kette −1 gegenüber Radarsensoren, aber Abstrahlung 6 für diesen Zug | 1 KP |
| Melden | Haken schlagen; Schnellboot/Fischer mit Bordgeschütz ausschalten (verrät Ort: Sicht +3) | 2 KP |
| Zuweisen | Abstrahlung Still + Kurswechsel | – |
| Wirkung | Abwehr (Abschnitt 7) | Munition, KP |

## 7. Abwehr

**Warnzeit** bestimmt die Zahl der Abwehrschritte gegen einen Flugkörperanflug:
- **lang** (eigenes Radar frei, Ziel ≥ 6 Hex entfernt): Flugabwehr-FK, Täuschkörper, Nahbereich
- **normal**: Täuschkörper, Nahbereich
- **kurz** (Abstrahlung still oder < 3 Hex): nur Nahbereich

| Mittel | Wirkung je Flugkörper | Vorrat (Fregatte) |
|---|---|---|
| Flugabwehr-FK | 55 % Abschuss, 2 FK je Ziel möglich | 8 |
| Täuschkörper | **35 % + 8 % je Punkt, den die passende Signatur unter 5 liegt** (Radarsuchkopf → Radar, IR-Suchkopf → IR) | 6 Salven |
| Nahbereich | 45 % Abschuss | unbegrenzt, 1× je FK |

Dies ist die zweite Lehre: **Geringe Signatur macht auch die Täuschung wirksamer.**

Torpedo: Ausweichen 30 % bei Äußerster Fahrt, Schlepptäuschkörper (Ausrüstung) +35 %. Mine: kein Wurf, Treffer
bei Einfahrt, wenn **2W6 + max(Magnetik, Akustik) ≥ 9**.

### 7.1 Schaden

| Treffer | Rumpf |
|---|---|
| Flugkörper | −3 |
| Torpedo | −5 |
| Mine | −4 |

Jeder Treffer: **Feuer an Bord** (IR +2, Sicht +1) bis zur Brandbekämpfung (2 KP). Rumpf ≤ ⅓: Höchstfahrt
Schleich. Rumpf 0: gesunken.

## 8. Vor dem Auslaufen: Lagebrief und Ausrüstung

- **Lagebrief**: Text und Karte mit vermuteten Bedrohungen. Auf Normal ist **eine** Angabe falsch (fehlt oder zuviel).
- **Ausrüstung**: 10 Punkte, frei verteilbar:

| Ausrüstung | Wirkung | Punkte |
|---|---|---|
| Radarabsorbierende Beschichtung | Radar −1 dauerhaft | 3 |
| Abgaskühlung | IR −1 dauerhaft | 3 |
| Schwingungsentkoppelte Maschinen | Akustik −1 dauerhaft | 3 |
| Entmagnetisierungsanlage | ermöglicht Entmagnetisierung | 2 |
| Zusätzliche Flugabwehr-FK | +4 | 2 |
| Zusätzliche Täuschkörper | +3 Salven | 1 |
| Störsender | ermöglicht Stören | 2 |
| Schleppsonar | erfasst U-Boote bis 3 Hex bei Schleichfahrt | 2 |
| Schlepptäuschkörper | gegen Torpedos | 1 |
| Bordhubschrauber | 1× pro Fahrt Aufklärung 4 Hex, im Startzug Radar +1, Sicht +1 | 3 |

## 9. Missionen und Schwierigkeit

| Mission | Ziel | Stufe |
|---|---|---|
| **Durchbruch** | Ausgang im Norden in 12 Zügen erreichen | v1 |
| **Lauschposten** | 3 Züge in einem Zielfeld still liegen (Abstrahlung still), dann zurück | v1 |
| Geleit | Versorger (folgt automatisch) heil durchbringen | später |
| Minenlücke | Flachwasser-Durchfahrt mit Minenfeld | später |

| Schwierigkeit | Bedrohungen | Lagebrief | Entdeckungsschwelle |
|---|---|---|---|
| Leicht | 3–4, keine Batterie | richtig | 11 (Sim: 10, Stufe 2: 9) |
| Normal | 5–6 | 1 Angabe falsch | 10 (Sim: 9, Stufe 2: 8) |
| Schwer | 7–8 | 2 Angaben falsch | 9 (Stufe 2: 7) |

## 10. Nachbesprechung und Wertung

- **Karte aus Gegnersicht**: jede Meldung, jeder Kontakt mit Zug und Ursache („Zug 3: Küstenradar, Radar 5 bei
  Breitseite, Überreichweite“).
- **Kettenverlauf** als Linie über die 12 Züge, höchster Stand markiert.
- **Welche Signatur hat dich verraten?** Anteil je Signatur an allen Kontakten.
- Wertung: Ziel erreicht 500, je übriger Zug 30, je Rumpfpunkt 40, je Zug mit Kette 0 20, Abzug je abgefeuertem
  Abwehrmittel 5. Rang: Schatten / Lotse / Kommandant / Entdeckt / Versenkt.
- **Tagesfahrt**: täglicher Seed, gleiche Fahrt für alle; Ergebnis als kurzer Text zum Teilen
  („Signatur 29.11. · Durchbruch · 10 Züge · 0 Treffer · Kette max. 2“).
- **Lehrmodus** (standardmäßig **aus**, zuschaltbar): zeigt bei jedem Wurf die Wahrscheinlichkeit („Küstenradar findet dich mit 42 %“).

## 11. Prüfung vor der Umsetzung

Simulation mit drei Spielweisen, je 2000 Seeds pro Schwierigkeit:
- **Rennfahrer**: immer Äußerste, Radar frei → Ziel Normal: **unter 20 %** Erfolg
- **Vorsichtiger**: Marsch, begrenzt, Bug zur bekannten Bedrohung → Ziel Normal: **50–65 %**
- **Kluger**: Haltung je nach Lage, Abschattung, Haken → Ziel Normal: **75–85 %**, Schwer 45–60 %

Weichen die Werte ab, werden Schwelle (10), Reichweiten und Täuschkörperformel angepasst und hier nachgetragen.

### 11.1 Ergebnis der Simulation (Stufe 1, 29.11.2026)

Aufruf: `node packages/signatur-core/sim/simulate.ts` (2000 Seeds je Feld; `--vorlage` rechnet mit den Startwerten).
Ergebnisdateien: `packages/signatur-core/sim/ergebnis-vorlage.txt` (vorher) und `sim/ergebnis.txt` (nachher).
Karte: 9 Spalten × 13 Reihen (Hochformat, Nord–Süd 13 Reihen), zwei Landzungen erzwingen einen Zickzack, kürzester
Weg 15–19 Hex. Bedrohungsauswahl Stufe 1: Leicht Radar, Peilstation, U-Boot (+ Radar oder Aufklärer);
Normal 2 Radar, Peilstation, Batterie, U-Boot (+ Aufklärer); Schwer 3 Radar, Peilstation, Batterie, U-Boot,
Aufklärer (+ Batterie oder U-Boot). Erfolg = Ausgang erreicht.

**Vorher (Startwerte):** praktisch jede Spielweise kommt durch (Normal: Rennfahrer 100 %, Vorsichtiger 100 %,
Kluger 100 %). Grund: Die Kette braucht fünf Züge Dauerkontakt, die Würfe gelingen selten, Eile verkürzt nur die
Zeit unter Beobachtung, und eine Salve aus zwei Flugkörpern wird fast immer abgewehrt.

**Nachher (Erfolg in %, Korvette / Fregatte):**

| Spielweise | Leicht | Normal | Schwer | Ziel Normal |
|---|---|---|---|---|
| Rennfahrer | 98 / 100 | **25 / 32** | 13 / 17 | < 20 |
| Vorsichtiger | 99 / 100 | **59 / 61** | 38 / 38 | 50–65 |
| Kluger | 100 / 100 | **79 / 76** | 62 / 54 (Ziel 45–60) | 75–85 |

**Geänderte Zahlen und Regeln** (alle in `packages/signatur-core/src/rules.ts`, dort mit „Sim:“ markiert):
- Entdeckungsschwelle 11/10/9 → **10/9/9** (Schwer wird über mehr Bedrohungen schwer).
- Reichweiten: Peilstation 7 → **9**, Entfernung zählt bei ihr nur **halb** (Abstrahlung hört man weit);
  U-Boot-Sonar 3 → **4**, Torpedo 2 → **3** Hex. Warnzeit „lang“ ab **8** statt 6 Hex.
- Täuschkörper: **25 % + 15 % je Punkt unter 4** (statt 35 % + 8 % unter 5), 0–90 %. Die Lehre wird schärfer:
  Radar 1 → 70 %, Radar 3 → 40 %, Radar 5 → 10 %.
- Fahrt wirkt aufs Radar: Schleich **Radar −1**, Äußerste **Radar +2** (Bugwelle, Kielwasser).
- **Äußerste Fahrt nur im Tiefwasser** (in Flachwasser/Engstelle höchstens 2 Hex).
- Küstenradar hat einen eigenen Empfänger: es nutzt **Radar oder Abstrahlung**, was mehr verrät.
- Peilstation liefert bei **Abstrahlung 5 (frei) einen Ort**, sonst nur Peilung; Peilungen allein tragen die
  Kette bis **Verfolgen** (statt Erfassen).
- Kette: Melden (2 → 3) geschieht **automatisch im selben Zug**; mehrere Sensoren mit Kontakt bringen bis zu
  **2 Schritte je Zug**, auch über Verfolgen hinaus; ab Melden trägt eine **höchstens 1 Zug alte Meldung** die
  Kette einen Zug ohne neuen Kontakt; nach einem Abschuss **bleibt die Feuerlösung stehen** (Stand 4).
  Abschuss weiterhin erst im Zug nach dem Zuweisen.
- Batterie: Salve **3** statt 2 Flugkörper, 4 Salven.

**Offen:** Der Rennfahrer liegt auf Normal mit 25 % (Korvette) bzw. 32 % (Fregatte) über dem Ziel < 20 %. In Stufe 1
fehlen die Sensoren, die Eile zusätzlich bestrafen (Schnellboot, Fischer, Minen); mit Stufe 2 erneut prüfen.
Leicht ist ohne Batterie fast nicht zu verlieren (nur das U-Boot schießt) – mit Stufe 2 nachschärfen.

### 11.2 Ergebnis der Simulation (Stufe 2, 29.11.2026)

Aufruf wie 11.1; `--stufe1` rechnet die Regeln von Stufe 2 mit den Zahlen nach Stufe 1 (vorher),
`--ohne-ausruestung` lässt die Ausrüstung weg. Ergebnisdateien: `sim/ergebnis-stufe2-vorher.txt` und `sim/ergebnis.txt`.
Neu in der Simulation: Ausrüstung, Wetterplan, Schnellboot, Fischer, Minen. Jede Spielweise fährt mit einer
**Standardausrüstung** (10 Punkte):

- Rennfahrer: Beschichtung, Abgaskühlung, Fla-FK, Täuschkörper, Schlepptäuschkörper (setzt auf Abwehr).
- Vorsichtiger: Beschichtung, entkoppelte Maschinen, Abgaskühlung, Täuschkörper.
- Kluger: Beschichtung, entkoppelte Maschinen, Entmagnetisierungsanlage, Täuschkörper, Schlepptäuschkörper; entmagnetisiert
  im Flachwasser, meidet vermutete Minen, schaltet ein gesichtetes Schnellboot mit dem Bordgeschütz aus.

**Vorher (Regeln Stufe 2, Zahlen Stufe 1):** Ausrüstung senkt die Signaturen dauerhaft, alles wird zu leicht
(Normal: Rennfahrer 54 / 55 %, Vorsichtiger 89 / 91 %, Kluger 97 / 96 %; Leicht Rennfahrer 79 / 88 %).

**Nachher (Erfolg in %, Korvette / Fregatte, 2000 Seeds):**

| Spielweise | Leicht | Normal | Schwer | Ziel |
|---|---|---|---|---|
| Rennfahrer | **44 / 48** | **14 / 17** | 5 / 8 | Normal < 20, Leicht ≤ 70 |
| Vorsichtiger | 88 / 89 | **56 / 58** | 25 / 33 | Normal 50–65 |
| Kluger | **97 / 97** | **81 / 77** | **52 / 49** | Normal 75–85, Schwer 45–60, Leicht ≥ 90 |

Alle Ziele erreicht, auch für die Fregatte (in Stufe 1 lag der Rennfahrer noch darüber).

**Geänderte Zahlen** (in `rules.ts` mit „Sim:“ markiert):
- Entdeckungsschwelle 10/9/9 → **9/8/7**.
- Abstrahlung **Frei 5 → 6** (freies Radar leuchtet; trifft den Rennfahrer, der sonst über Abwehr durchkommt).
- Batterie: Salve 3 → **4** Flugkörper. Schnellboot (Startwerte Stufe 2): Salve 2 → **3**, Vorrat 2 → **3** Salven.
- Täuschkörper: **35 % + 25 % je Punkt unter 4** (Stufe 1: 25 % + 15 %), 0–90 %; Anteil Radarsuchköpfe 70 → **85 %**.
  Die Lehre wird schärfer: Radar 2 → 85 %, Radar 3 → 60 %, Radar 5 und mehr → 10 % bzw. 0 %.
- Bedrohungen je Schwierigkeit (Abschnitt 9 bleibt bei 3–4 / 5–6 / 7–8):
  Leicht Küstenradar, Peilstation, **Schnellboot** (+ U-Boot, Fischer oder Minenfeld);
  Normal 2 Küstenradar, Peilstation, Batterie, **Schnellboot** (+ U-Boot, Fischer, Minenfeld oder Aufklärer);
  Schwer 3 Küstenradar, Peilstation, Batterie, U-Boot, **Schnellboot** (+ Fischer, Minenfeld, Aufklärer oder Batterie).
  Das Schnellboot macht Leicht verlierbar.

**Festgelegte Regeln Stufe 2** (in der Vorlage offen):
- Ausrüstung wird **nach dem Lagebrief** gewählt (Ablauf: Start → Lagebrief → Ausrüstung → Auslaufen), jede höchstens einmal.
- Lagebrief-Fehler: je Fehler 50 % „fehlt“ (eine echte Bedrohung samt Marke und Text weg) oder „zu viel“ (erfundene
  Bedrohung mit Marke). Die Nachbesprechung deckt beides auf.
- Wetter: Start klar 50 %, Dunst 20 %, Seegang 15 %, Überreichweite 15 %; 0/1/2 Wechsel mit 30/45/25 %, zwischen Zug 3
  und 10, je Wechsel 35 % Tag/Nacht, sonst anderes Wetter. Vorhersage: Zeitraum von 3 Zügen um den wahren Wechsel,
  mit 20 % „X oder Y“. Dunst senkt auch die eigene Sichtweite um 1; Überreichweite gilt für Küstenradar, Aufklärer,
  Schnellboot und das eigene Radar.
- Störsender (1 KP): Kette −1 bei jeder Seite mit Radarsensor in Reichweite; gestörte Radarsensoren würfeln in
  diesem Zug nicht über Radar oder Abstrahlung (nur noch Sicht); dafür Abstrahlung 6 – die Peilstation ortet dich.
- Bordhubschrauber: 0 KP, einmal je Fahrt; zeigt alle Bedrohungen außer Minen im Umkreis von 4 Hex als Marke.
- Schleppsonar: bei Schleichfahrt U-Boote bis 3 Hex als Marke mit Ort.
- Bordgeschütz (2 KP): nur auf eine **eigene Sichtung** (Radar, Ausguck, Hubschrauber) aus dem letzten Zug, höchstens
  3 Hex, 75 % Treffer; Sicht +3 in diesem Zug. Beim Fischer wird der Funkmast zerstört (er meldet nichts mehr).
- Schnellboot: 2 Hex je Zug, mit Spur auf den gemeldeten Ort zu (bis 2 Hex heran), sonst Streife im Norden; gehört
  zur Küste und ist dort Schütze wie die Batterie. Sein Navigationsradar ist per ESM zu peilen.
- Fischer: treibt (30 % je Zug ein Feld); eine **Fehlmeldung** führt die Kette an den falschen Ort – schießt die
  Küste darauf (≥ 2 Hex daneben), fliegen die Flugkörper vorbei. Eigene Ortung schlägt Fischermeldung.
- Minenfeld: ein Flachwasserfeld und bis zu zwei flache Nachbarn, höchstens ein Wurf je Feld und Zug; ein Treffer
  hinterlässt eine Marke „Minen!“. Keine Kette.
- Nachbesprechung aus Gegnersicht: Schieberegler Gesamtbild/Zug 1…n; je Zug Orte aller Bedrohungen, Würfe mit
  Wahrscheinlichkeit (Kontakt rot, Fehlwurf grau), Meldungen samt Fehlmeldungen, Kettenstand und vermuteter Ort je
  Seite, verräterische Signatur; dazu wahre Lage mit Lagebrief-Fehlern und Wetterverlauf.

**Offen:** Schwer ist für den Vorsichtigen (25 / 33 %) deutlich härter als in Stufe 1 (38 %) – gewollt, aber im
Spieltest prüfen. Jagd mit dem Bordgeschütz auf Fischer bewertet die Simulation nicht.

## 12. Technik

- `packages/signatur-core`: Regeln als reine Funktionen, Zufall aus Seed (deterministisch), Tests mit `node --test`,
  Simulation `sim/`. Keine Fremdpakete, wie `game-core`.
- `apps/signatur`: Vite, React, Tailwind, Karte als SVG (kein PixiJS nötig), PWA offline, Spielstand im Browser.
  Nutzt Farben und Schrift von TIDEFRONT.
- Kein Server nötig; Auslieferung **eigenständig** als statische Dateien in eigenem Container (nginx), getrennt von TIDEFRONT.

## 13. Umsetzungsstufen

1. **Kern**: Karte, Korvette und Fregatte, Haltung, Signaturleiste, Kette, Küstenradar, Peilstation,
   Seefernaufklärer, Batterie, U-Boot; Mission Durchbruch; einfache Nachbesprechung. Simulation.
2. **Tiefe** – **erledigt** (29.11.2026, Branch `stufe-2`): Ausrüstung, Lagebrief mit Fehlern, Wetter, Schnellboot,
   Fischer, Minen, Schwierigkeiten, Lehrmodus (bleibt standardmäßig aus), vollständige Nachbesprechung mit Gegnersicht.
   Simulation: Abschnitt 11.2.
3. **Mehr** – Regeln Abschnitt 15 (Tagesfahrt, Missionen, Schauplätze, klügere Gegner, Feldzug, Auszeichnungen, eigenes U-Boot), Simulation 11.3. Zerstörer weiter offen.

## 14. Entscheidungen (29.11.2026)

1. Name: **Signatur**.
2. Lehrmodus: **standardmäßig aus**, in den Einstellungen zuschaltbar; Wahrscheinlichkeiten immer in der Nachbesprechung.
3. Auslieferung: **eigenständig** (eigener Container, eigene Adresse), nicht unter TIDEFRONT.
4. Adresse: **https://signatur.metaluna9.i234.me** (vorhandener Proxy → eigener Container auf dem Pi, Port 8081).
5. Bestenliste: offen, v1 nur lokal und Teilen als Text.
6. Zahlen und Regeln als Startwerte **freigegeben**; Stufe 1 starten.

## 15. Stufe 3: Neue Inhalte (Regeln, Startwerte – Simulation in 11.3)

Alle Zahlen sind Startwerte; was die Simulation ändert, steht in `rules.ts` mit „Sim:“ und in Abschnitt 11.3.
Der Spielstand bleibt reines JSON; alle neuen Felder sind optional, alte Fahrten (Durchbruch im Sund) laufen unverändert.

### 15.1 Tagesfahrt

- **Datum** nach Uhrzeit **Europe/Berlin** (Tageswechsel um Mitternacht deutscher Zeit), Seed `tag-JJJJ-MM-TT`.
- Feste Rotation je Tag (für alle gleich): **Schiff** wechselt täglich Korvette → Fregatte → U-Boot; **Schwierigkeit**
  nach Wochentag (Mo leicht, Di normal, Mi normal, Do leicht, Fr normal, Sa schwer, So schwer); **Schauplatz** täglich
  reihum (Sund, Fjord, Inselkette, Küste); **Mission** aus den für das Schiff erlaubten Missionen, aus dem Datum gezogen.
- **Ergebnistext zum Teilen**: `Signatur 29.11. · Fjord · Lauschposten · U-Boot · normal · Erfüllt in 11 Zügen ·
  0 Treffer · Kette ▁▁▂▃▂▁ max. 3 · 640 Punkte (Lotse)`. Die Kettenzeile zeigt den höchsten Stand je Zug als Balken.

### 15.2 Missionen

| Mission | Ziel | Züge | Schiffe |
|---|---|---|---|
| **Durchbruch** | Reihe 0 (Norden) erreichen | 12 | alle |
| **Lauschposten** | ins Zielfeld, dort **3 Züge still liegen** (kein Weg, Abstrahlung still; U-Boot nicht aufgetaucht), dann zurück zum Südrand | 14 | alle |
| **Geleit** | Versorger folgt automatisch; **beide** müssen Reihe 0 erreichen | 14 | Korvette, Fregatte |
| **Minenlücke** | Durchbruch durch eine verminte Flachwasser-Durchfahrt | 12 | alle |
| **Geleitzug abfangen** | Torpedotreffer auf den Geleitzug, danach Nord- oder Südrand erreichen | 12 | nur U-Boot |

- Erfüllt = Status `durchbruch` (bleibt der Erfolgsstatus aller Missionen); Versorger gesunken = Status `verloren`.
- **Lauschposten**: Zielfeld 7–9 Hex vom Start, im Wasser, nicht im Flachwasser. Die stillen Züge müssen nicht
  hintereinander liegen. Wer das Feld verlässt, behält die bereits gezählten Züge.
- **Geleit**: Versorger (Signaturen nach 3.1: Rumpf 7, Radar 5, IR 3, Akustik 4, Magnetik 4, Sicht 5, Abstrahlung 1)
  startet auf dem Startfeld und fährt je Zug **bis 2 Hex auf der Spur des Schiffs** hinterher, höchstens bis ein Feld
  hinter das Schiff. Jeder Sensor würfelt einmal gegen das **auffälligere** der beiden (kleinster benötigter Wurf); der
  Kontakt meldet den Ort dessen, was gesehen wurde. Schüsse gehen auf das gemeldete Ziel. Abwehr des Versorgers:
  eigene Nahbereichsabwehr 30 %; die Fla-FK des Schiffs schützen ihn bei Warnzeit „lang“, wenn er höchstens 2 Hex
  entfernt ist; Täuschkörper schützen nur das Schiff. Minen würfeln auch gegen ihn. Kein Ausweichen gegen Torpedos.
- **Minenlücke**: Die Durchfahrt (eine Reihe aus 2–4 Flachwasserfeldern quer zum Weg) ist bis auf **ein Feld**
  vermint; zusätzlich liegt ein normales Minenfeld. Der Lagebrief nennt die Lücke mit 60 % richtig, sonst ein Nachbarfeld.
  Hilfen: Entmagnetisierung (Magnetik −2), Schleichfahrt (Akustik −1) und neue Ausrüstung **Minenmeidesonar**
  (2 Punkte): bei Schleich- oder Marschfahrt zeigt es Minen in den Nachbarfeldern als Marke „Minen!“.
- **Geleitzug abfangen**: Ein Geleitzug (2 Hex je Zug, laut: Akustik 5) quert den Schauplatz von West nach Ost oder
  umgekehrt, begleitet von einer U-Jagd-Fregatte. Ein Torpedotreffer erfüllt den ersten Teil.

### 15.3 Schauplätze

Alle erfunden, Hexraster 9 × 13, Start am Südrand, Ziel Reihe 0, aus dem Seed erzeugt.

| Schauplatz | Bild | kürzester Weg | Besonderheit |
|---|---|---|---|
| **Sund** (Kalvarsund) | wie bisher, zwei Landzungen | 15–19 | – |
| **Fjord** (Skarvfjord) | gewundene, 2–3 Hex breite tiefe Rinne zwischen Felswänden, flache Schwelle an der Mündung | 13–18 | viel Abschattung, Sprungschicht häufig (80 %) |
| **Inselkette** (Holmskär) | drei Inselriegel quer, Durchlässe dazwischen, Flachwasser um die Inseln | 12–16 | viele Wege, viel Flachwasser |
| **Küste** (Hafen Brennvik) | Küste an einer Seite, offene See an der anderen, im Norden eine Mole mit 2 Hex breiter Einfahrt | 12–16 | wenig Abschattung, viel Tiefwasser |

**Gültigkeitsprüfung** (`validateScenario`): Startfeld Wasser; ein Weg zum Ziel existiert und liegt im Längenbereich;
für jede Mission ist das Ziel erreichbar (Lauschposten: Zielfeld und Rückweg; Minenlücke: Weg durch die Lücke);
Landsensoren auf Küstenland, U-Boot und Horchkette nur über Tiefwasser, Minen nur im Flachwasser; keine Bedrohung
näher als 3 Hex am Start; Minen versperren außer in der Minenlücke nie alle Wege. Ungültige Karten werden verworfen und
mit dem nächsten Zufallswert neu erzeugt (deterministisch).

### 15.4 Klügere Gegner und Gegner-Schnittstelle

Alle Entscheidungen der Gegenseite laufen über eine austauschbare Schnittstelle: `enemyView(state)` liefert **nur
gegnerisches Wissen** (eigene Einheiten, Kettenstände, Meldungen und Ortungen der letzten Züge, Karte, Umwelt, Art des
Schiffs), ein Gegner-Spieler `EnemyController(view, rng, rules) → EnemyOrders` antwortet mit Bewegungen, Sensoren aus,
aktivem Sonar und Feuerverbot. Die eingebaute KI ist eine Implementierung davon (später auch ein Mensch).

- **Schnellboot**: mit frischer Ortung auf den Ort zu (bis 2 Hex heran). Reißt die Spur ab, **sucht** es: es fährt zum
  vermuteten Ort = letzte Ortung, um die beobachtete Fahrt weitergeschoben (aus den letzten zwei Ortungen), und
  kreist dort 3 Züge, danach Streife.
- **Seefernaufklärer**: ohne Wissen Streifen wie bisher; ab Kette 1 fliegt er **zum vermuteten Ort**, ab Kette 2 kreist
  er darüber (Kurs so, dass er am Ende des Zugs 1 Hex daneben steht).
- **U-Boot (Gegner)**: ohne Kontakt **lauert es an Engstellen** (Tiefwasser neben Engstelle oder dem engsten Abschnitt
  des kürzesten Wegs), mit Kontakt nähert es sich.
- Die KI sieht nie die wahre Lage des Spielers, nur ihre eigenen Kontakte (auch Fehlmeldungen).

### 15.5 Feldzug

- **5–8 Fahrten** hintereinander (Länge aus dem Seed oder gewählt), Mission und Schauplatz aus dem Seed reihum,
  Schwierigkeit steigt: erstes Drittel leicht, dann normal, letzte Fahrt(en) schwer.
- **Bleibt erhalten**: Rumpf, Flugabwehr-FK, Täuschkörper (U-Boot: Torpedos, Geräuschtäuschkörper), Ausrüstung.
  Feuer wird zwischen den Fahrten gelöscht, die Batterie geladen.
- **Werftpunkte** nach jeder Fahrt: 3 Grund + 4 bei Erfolg + 1 je Rang über „Kommandant“ (Lotse +1, Schatten +2).
  Kosten: 1 Rumpfpunkt = 1, 2 Fla-FK = 1, 1 Täuschkörpersalve = 1, 2 Torpedos = 1, 1 Geräuschtäuschkörper = 1,
  Ausrüstung = ihre Punkte (an Bord höchstens 10 Punkte; Ausbau ohne Erstattung). Nicht ausgegebene Punkte bleiben.
- **Ende**: nach der letzten Fahrt oder wenn das Schiff sinkt (oder der Versorger verloren geht: zählt als gescheiterte
  Fahrt, der Feldzug geht weiter). **Endwertung** = Summe der Fahrtwertungen + 200 je erfüllter Mission + 300, wenn
  das Schiff den Feldzug übersteht. Zustand ist reines JSON.

### 15.6 Auszeichnungen und Statistik

Reine Prüffunktionen über einem **Fahrtergebnis** (`summarizeResult`), dazu Bestwerte je Schiff/Schwierigkeit/Mission
über eine Liste von Ergebnissen. Nur Messbares:

| Auszeichnung | Bedingung |
|---|---|
| Schatten | erfüllt, nie über Kette 1 |
| Ohne einen Schuss | erfüllt, kein Geschütz, kein Torpedo, kein Abwehrmittel |
| Nachtfahrt | erfüllt, jeder Zug bei Nacht |
| Unversehrt | erfüllt, kein Treffer |
| Eilig | erfüllt mit mindestens 4 Zügen Rest |
| Spürnase | jede im Lagebrief **fehlende** Bedrohung selbst aufgeklärt (Sichtung, Radar, Sonar, Hubschrauber); erfundene Angaben sind nicht messbar |
| Stiller Lauscher | Lauschposten erfüllt, nie über Kette 2 |
| Guter Hirte | Geleit erfüllt, Versorger ohne Treffer |
| Minenlotse | Minenlücke erfüllt ohne Minentreffer |
| Tiefgang | U-Boot, erfüllt, nie aufgetaucht |
| Wolf | Geleitzug abfangen erfüllt, nie über Kette 2 |

### 15.7 Eigenes U-Boot (dritte Schiffsklasse)

**Rumpf 5, 3 KP, Höchstfahrt 3 Hex.** Statt der Abstrahlungslogik zählt die **Tiefe** (jeden Zug wählbar):

| Tiefe | Radar | Sicht | IR | Akustik | Magnetik | Abstrahlung | eigene Sensoren |
|---|---|---|---|---|---|---|---|
| **Aufgetaucht** | 4 | 3 | 3 | 4 (Diesel) | 3 | nach Haltung (frei möglich) | Radar, Ausguck, ESM, Sonar |
| **Sehrohrtiefe** | 1 (Mast) | 1 | 1 | 2 | 3 | 1 (still) | Sehrohr (Sicht 2), ESM, Sonar |
| **Tief** | – | – | – | 2 | 3 | – | nur Sonar |

„–“: nicht erfassbar. Fahrt wirkt auf Akustik wie bei Schiffen (Schleich −1, Äußerste +2), auf Radar/Sicht/IR nur
aufgetaucht. **Tiefenwechsel kostet 1 Hex Bewegung je Stufe** (Aufgetaucht ↔ Tief: 2). **Tief nur über Tiefwasser und
Engstelle**, Flachwasser verbietet „Tief“. Getaucht ist Abstrahlung immer still.

- **Batterie 20**: getaucht je Zug Schleich 1 / Marsch 2 / Äußerste 4. **Aufgetaucht** lädt der Diesel 6 je Zug.
  **Schnorcheln** (Maßnahme, 1 KP, nur Sehrohrtiefe) lädt 6, aber Akustik +2, Radar +1, IR +1. Ein Befehl, der die
  Batterie unter 0 brächte, ist ungültig: **leere Batterie = auftauchen** (oder schnorcheln).
- **Sprungschicht** (Thermokline): je Fahrt mit 55 % vorhanden (Fjord 80 %, Inselkette 35 %); steht im Lagebrief.
  Unter ihr (Tief) **Akustik −2 gegen Überwasser-Sonar** (Fregatte passiv) und Aktivsonar 2 statt 4.
- **Gegner gegen das U-Boot** (sie alle melden an die Küste, eine gemeinsame Kette):

| Gegner | Sensor (Signatur, Reichweite) | Waffe |
|---|---|---|
| Küstenradar, Fischer, Schnellboot | wie bisher, nur gegen Aufgetaucht/Mast | Schnellboot: Flugkörper nur gegen Aufgetaucht |
| Peilstation | Abstrahlung | – |
| Seefernaufklärer | Radar/Sicht 4, **Sonarbojen** Akustik 2, **MAD** Magnetik 1 | Leichttorpedo (1 Hex) |
| U-Jagd-Hubschrauber | **Tauchsonar** Akustik 3 (springt bis 4 Hex je Zug), Radar/Sicht 3 | Leichttorpedo (1 Hex) |
| U-Jagd-Fregatte | Passivsonar Akustik 4 (Schicht wirkt), Radar/Sicht 4; **Aktivsonar** (KI-Entscheidung) 4 Hex mit Wert nach Tiefe: aufgetaucht 6, Sehrohr 5, Tief 4, unter Schicht 2 – verrät sich (Marke beim Spieler) | Schwergewichtstorpedo / Wasserbomben (3 Hex) |
| Horchkette | Akustik 2 um jedes ihrer 3 Felder am Meeresboden (Schicht wirkt nicht) | – (meldet) |
| Minenfeld | Magnetik/Akustik wie bisher | Mine |

- **Abwehr gegen Torpedos**: Ausweichen bei Äußerster Fahrt 30 %, **Geräuschtäuschkörper** +40 % (Vorrat aus
  Ausrüstung, je Angriff einer), **Tiefenwechsel durch die Schicht** in diesem Zug +30 %; höchstens 90 %.
  Schaden: Leichttorpedo 3, Schwergewichtstorpedo/Wasserbomben 4, Mine 4, Flugkörper 3.
- **Eigener Torpedo** (2 KP, Vorrat 6): auf eine eigene Ortung (Sonar, Sehrohr, Radar) eines Überwasserziels
  (Schnellboot, U-Jagd-Fregatte, Geleitzug) aus dem letzten Zug, höchstens 3 Hex; Treffer 70 % (Fregatte 55 %).
  **Verrät den Ort**: Akustik +2 in diesem Zug, die Küste erhält sofort eine Ortung (Kette mindestens 2, mit Schütze 3).
- **Eigenes Sonar** (passiv): hört Überwasserschiffe bis 4 Hex (aufgetaucht 3, bei Äußerster Fahrt taub), ein
  aktives Sonar bis 8 Hex. Aufklärer und Hubschrauber hört es nicht (außer das Tauchsonar beim Senden, 4 Hex).
- **Ausrüstung U-Boot** (eigene Liste, 10 Punkte): Schallschluckende Beschichtung (Akustik −1, 3), Zusatzbatterie
  (+8, 3), Geräuschtäuschkörper (+3, 2), Zusätzliche Torpedos (+3, 1), Radararmer Schnorchel (Schnorcheln ohne
  Radar-/IR-Aufschlag, 2), Entmagnetisierungsanlage (2), Schleppantenne (Sonar +2 Hex, 2).
- **Missionen**: Durchbruch (getaucht), Lauschposten, Minenlücke, Geleitzug abfangen; Geleit ist ausgeschlossen.
- Kette, Wertung und Nachbesprechung aus Gegnersicht gelten unverändert.
