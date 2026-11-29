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

### 11.3 Ergebnis der Simulation (Stufe 3, 29.11.2026)

Aufruf: `node packages/signatur-core/sim/simulate3.ts [--seeds 150] [--diff leicht|normal|schwer|alle]
[--class korvette|fregatte|uboot|alle] [--theater …] [--mission …] [--feldzug 150]` (`npm run sim3 -w @signatur/core`),
Einzelverläufe mit `sim/diag3.ts`, Kartenprüfung mit `sim/karten.ts`. Ergebnisdatei: `sim/ergebnis-stufe3.txt`.
Wegen der Menge der Felder 150 Seeds je Feld (Leicht/Schwer der Korvette 80); die Tabelle der Stufe 2 (Sund/Durchbruch)
weiter mit 2000 Seeds (`sim/ergebnis.txt`). Werte: **Erfolg in % Rennfahrer / Vorsichtiger / Kluger**; Ziele wie
Abschnitt 11 (Normal < 20 / 50–65 / 75–85; Schwer Kluger 45–60; Leicht Rennfahrer ≤ 70, Kluger ≥ 90).

**Spielweisen** (sehen nur Spielerwissen): Schiffe wie 11.2, dazu missionsgerecht – Ziel ist das Zielfeld der Phase
(`objectiveHexes`), am Lauschposten/Treffpunkt still liegen, beim Geleit auf den Versorger warten, Restzüge zählen
Lauschen und Rückweg mit. **U-Boot**: *Rennfahrer* aufgetaucht, Äußerste, Radar frei; *Vorsichtiger* Sehrohrtiefe,
Marsch, schnorchelt ab Batterie 8; *Kluger* so tief wie möglich (Tiefenwechsel darf ein Feld kosten), schleicht nur bei
viel Zeit, schnorchelt nur ohne Bedrohung in der Nähe, bei Alarm 2+ Hex weg vom gemeldeten Ort mit Haken und tief.
U-Boot-Ausrüstung: Rennfahrer Torpedos, Täuschkörper, Batterie, Schnorchel; Vorsichtiger Beschichtung, Batterie,
Täuschkörper, Torpedos; Kluger Beschichtung, Batterie, Täuschkörper, Schnorchel.

**Stufe 2 nachgerechnet** (Sund/Durchbruch, mit der neuen Gegner-KI, 2000 Seeds): Korvette Normal 13 / 50 / 79,
Fregatte 18 / 51 / 76; Leicht Korvette 40 / 84 / 96, Schwer Kluger 51 (Korvette) / 47 (Fregatte). Alle Ziele bleiben erfüllt.

**Korvette, Normal**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 14/51/85 | 29/44/85 | 22/50/77 | 23/66/83 | – |
| lauschposten | 0/57/79 | 0/61/81 | 0/33/56 | 0/69/83 | – |
| geleit | 21/49/87 | 13/39/66 | 21/57/73 | 27/59/77 | 20/54/53 |
| minenluecke | 5/43/69 | 9/33/61 | 11/40/71 | 19/51/75 | – |
| sperrlinie | – | – | – | – | 31/49/75 |
| treffpunkt | – | – | – | – | 3/76/74 |
| abschuetteln | – | – | – | – | 14/66/64 |

**Fregatte, Normal**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 15/56/80 | 35/43/82 | 24/58/77 | 33/63/83 | – |
| lauschposten | 0/51/66 | 0/51/63 | 0/33/49 | 0/56/73 | – |
| geleit | 21/63/81 | 17/54/62 | 32/69/77 | 31/72/80 | 20/61/53 |
| minenluecke | 14/59/86 | 19/51/85 | 22/65/87 | 27/70/85 | – |
| sperrlinie | – | – | – | – | 37/58/80 |
| treffpunkt | – | – | – | – | 5/68/58 |
| abschuetteln | – | – | – | – | 10/56/52 |

**U-Boot, Normal**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 9/47/68 | 19/71/87 | 19/88/84 | 23/68/77 | – |
| lauschposten | 0/74/74 | 0/83/83 | 0/69/69 | 0/64/91 | – |
| minenluecke | 3/49/49 | 5/62/41 | 6/76/65 | 12/67/52 | – |
| abfangen | 17/67/43 | 24/67/74 | 13/51/5 | 32/49/25 | – |
| sperrlinie | – | – | – | – | 66/78/85 |
| treffpunkt | – | – | – | – | 34/83/92 |
| abschuetteln | – | – | – | – | 12/48/40 |

**Korvette, Leicht**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 40/81/94 | 63/81/98 | 48/80/93 | 50/89/99 | – |
| lauschposten | 0/94/99 | 0/93/98 | 0/74/84 | 0/98/100 | – |
| geleit | 53/84/98 | 56/89/99 | 48/85/91 | 41/95/98 | 83/90/93 |
| minenluecke | 50/73/85 | 28/59/74 | 25/73/75 | 43/78/85 | – |
| sperrlinie | – | – | – | – | 83/89/96 |
| treffpunkt | – | – | – | – | 36/98/96 |
| abschuetteln | – | – | – | – | 68/95/90 |

**Korvette, Schwer**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 3/23/49 | 29/21/61 | 6/24/61 | 13/29/56 | – |
| lauschposten | 0/28/40 | 0/35/49 | 0/13/31 | 0/25/46 | – |
| geleit | 13/25/45 | 1/21/36 | 11/28/45 | 13/33/41 | 15/28/44 |
| minenluecke | 8/18/49 | 3/15/43 | 4/19/34 | 5/39/46 | – |
| sperrlinie | – | – | – | – | 26/31/71 |
| treffpunkt | – | – | – | – | 0/40/54 |
| abschuetteln | – | – | – | – | 3/36/28 |

**U-Boot, Leicht**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 27/87/94 | 40/98/97 | 45/96/95 | 35/89/98 | – |
| lauschposten | 0/97/98 | 0/97/99 | 0/95/91 | 0/89/99 | – |
| minenluecke | 14/67/57 | 25/73/46 | 27/91/72 | 25/83/62 | – |
| abfangen | 43/79/46 | 49/78/83 | 37/56/8 | 49/65/27 | – |
| sperrlinie | – | – | – | – | 65/88/88 |
| treffpunkt | – | – | – | – | 52/81/96 |
| abschuetteln | – | – | – | – | 35/79/59 |

**U-Boot, Schwer**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 1/23/33 | 7/39/64 | 10/55/54 | 19/47/64 | – |
| lauschposten | 0/39/44 | 0/55/58 | 0/23/30 | 0/30/78 | – |
| minenluecke | 1/20/30 | 3/22/32 | 3/51/50 | 5/42/41 | – |
| abfangen | 15/54/41 | 5/49/68 | 5/37/5 | 27/44/25 | – |
| sperrlinie | – | – | – | – | 53/82/77 |
| treffpunkt | – | – | – | – | 27/68/78 |
| abschuetteln | – | – | – | – | 2/17/10 |

**Feldzug** (150 Feldzüge je Spielweise, Normal-Rotation leicht → schwer; Werft repariert zuerst, lädt dann nach):

| Schiff | Spielweise | Ø Fahrten bis Ende/Versenkung | Ø erfüllt | übersteht den Feldzug |
|---|---|---|---|---|
| Korvette | Rennfahrer / Vorsichtiger / Kluger | 2,0 / 4,0 / 5,2 | 0,7 / 2,9 / 4,1 | 0 / 8 / 27 % |
| Fregatte | Rennfahrer / Vorsichtiger / Kluger | 2,2 / 3,9 / 5,2 | 0,9 / 2,8 / 4,1 | 0 / 9 / 31 % |
| U-Boot | Rennfahrer / Vorsichtiger / Kluger | 1,6 / 4,2 / 5,2 | 0,4 / 3,0 / 3,5 | 0 / 15 / 35 % |

**Geänderte Zahlen und Regeln** (in `rules3.ts`/Code mit „Sim:“; Endwerte in Abschnitt 15 eingetragen):
- Schwellenaufschläge je Mission (Lauschposten +1, Geleit +2, Minenlücke +1, Abfangen +2, Treffpunkt +1, Abschütteln +3),
  je Schauplatz (Inselkette −1), gegen das U-Boot +1 und je Schauplatz (Inselkette +1, Küste −1, Offene See −2).
- Versorger Radar/Sicht 5 → 4, Nahbereich 30 → 45 %, Fla-FK-Schutz auch bei normaler Warnzeit.
- Abschütteln: Fühlungshalter dreht nach 3 Zügen ab, Ablösung 3 Züge später; erfüllt bei Kette 0 (statt 2 Züge auf 0).
- Funkpeilung nur bei freier Abstrahlung (sonst peilte sie den stillen Spieler über 12 Hex).
- U-Boot: Akustik getaucht 2 → 3; Sonarbojen −1 und MAD −2, beide nur auf Verdacht; Aktivsonar 6/5/4/2 → 5/4/3/1;
  Leichttorpedo 1 → 2 Hex; Schaden Leicht-/Schwergewichtstorpedo 3/4 → 4/5; Geräuschtäuschkörper 40 → 35 %,
  Ausweichen nur getaucht; Flugkörperbatterie in der U-Boot-Liste (nur gegen Aufgetaucht); geteilte Feuerlösung der U-Jagd.
- Gegner-KI misst den Wasserweg (vorher Luftlinie: Schiffe verirrten sich in Buchten).

**Abweichungen (offen):**
- **Fjord** begünstigt Tempo: Rennfahrer 29–35 % (Ziel < 20), Vorsichtiger 43–44 % (Ziel 50–65), Kluger im Ziel. Die
  Schwelle allein kann das nicht trennen; eher Fjord-Gegner (Batterie mit Blick in die Rinne) ändern.
- **Offene See**: Rennfahrer bei Sperrlinie 31–37 % zu hoch; Treffpunkt, Geleit und Abschütteln: der Kluge liegt unter
  dem Vorsichtigen (Spielweise wählt Deckung schlecht, nicht die Regel) – im Spieltest prüfen.
- **Minenlücke**: Vorsichtiger 33–51 % etwas niedrig, U-Boot-Kluger 41–65 % unter Ziel (er kann im Flachwasser nicht tief).
- **Geleitzug abfangen** (U-Boot) streut stark (Kluger 5–74 %); in der Inselkette fast unmöglich – Mission dort ggf.
  sperren oder Geleitzugroute verlegen.
- **Lauschposten in der Inselkette** (Schiffe): Vorsichtiger 33 %, Kluger 56 % – zu schwer (Zielfeld oft zwischen den
  Riegeln, Rückweg lang); Aufschlag je Schauplatz und Mission getrennt wäre nötig.
- **U-Boot auf offener See**: der aufgetauchte Rennfahrer kommt durch die Sperrlinie zu oft durch (66 %), Abschütteln
  ist für alle zu schwer (Kluger 40 %). Auch mit Flugkörpern des Zerstörers gegen Aufgetaucht (Sim) bleibt
  es bei 62 % – auf offener See fehlen Schützen in der Fläche; im Spieltest einen zweiten Verband prüfen.
- **U-Boot Sund** etwas schwer (Kluger 68 %), Inselkette-Lauschposten 69 %. **Schwer** für das U-Boot im Sund/in der
  Inselkette unter 45 %.
- Leicht: Rennfahrer bleibt überall ≤ 70 % außer Offene See Geleit (83 %) und U-Boot-Sperrlinie (65 %, im Ziel).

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

## 15. Stufe 3: Neue Inhalte

Startwerte aus dem Entwurf; was die Simulation geändert hat, steht hier bereits mit dem Endwert und in `rules3.ts`
mit „Sim:“ (Herleitung in 11.3). Der Spielstand bleibt reines JSON; alle neuen Felder sind optional. Eine Fahrt
**Sund/Durchbruch mit Korvette oder Fregatte entsteht wie in Stufe 2** (gleicher Seed = gleiche Karte und Lage).

### 15.1 Tagesfahrt

- **Datum** nach Uhrzeit **Europe/Berlin** (Tageswechsel um Mitternacht deutscher Zeit), Seed `tag-JJJJ-MM-TT`.
- Feste Rotation (für alle gleich): **Schiff** täglich Korvette → Fregatte → U-Boot; **Schwierigkeit** nach Wochentag
  (Mo leicht, Di normal, Mi normal, Do leicht, Fr normal, Sa schwer, So schwer); **Schauplatz** täglich reihum (Sund,
  Fjord, Inselkette, Küste, Offene See); **Mission** aus den für Schiff und Schauplatz erlaubten, aus dem Seed gezogen.
- **Ergebnistext**: `Signatur 29.11. · Fjord · Lauschposten · U-Boot · schwer · Erfüllt in 11 Zügen · 0 Treffer ·
  Kette ▁▁▂▃▂▁ max. 3 · 640 Punkte (Lotse)`; die Balken zeigen den höchsten Kettenstand je Zug.

### 15.2 Missionen

| Mission | Ziel | Schiffe | Schauplätze |
|---|---|---|---|
| **Durchbruch** | Nordrand (Reihe 0) erreichen | alle | Küstengewässer |
| **Lauschposten** | ins Zielfeld, dort **3 Züge still liegen** (kein Weg, Abstrahlung still; U-Boot nicht aufgetaucht), dann zurück zum Südrand | alle | Küstengewässer |
| **Geleit** | Versorger folgt automatisch; **beide** erreichen den Nordrand | Korvette, Fregatte | alle (auch „Geleit über den Ozean“) |
| **Minenlücke** | Durchbruch durch eine verminte Flachwasser-Durchfahrt | alle | Küstengewässer |
| **Geleitzug abfangen** | Torpedotreffer auf den Geleitzug, danach Nord- oder Südrand | nur U-Boot | Küstengewässer |
| **Durch die Sperrlinie** | Nordrand durch die Enge zwischen zwei Inseln (Horchkette, U-Boot-Streifen) | alle | Offene See |
| **Treffpunkt mit Versorger** | ab Zug X im Zielfeld stehen, in einem Zug **ohne jeden Kontakt** (sonst dreht der Versorger ab und versucht es im nächsten Zug; Fenster 3 Züge) | alle | Offene See |
| **Abschütteln** | Start mit Kette 2 durch einen Fühlung haltenden Aufklärer; erfüllt, sobald am Ende eines Zugs **jede** Kette 0 ist | alle | Offene See |

- Erfüllt = Status `durchbruch` (bleibt der Erfolgsstatus aller Missionen); Versorger gesunken = Status `verloren`.
- **Zuganzahl**: kürzester nötiger Weg ≈ **70 % der Marschreichweite** (2 Hex je Zug), aufgerundet, 10–22 Züge;
  Lauschposten: Hinweg + Rückweg, dazu die 3 stillen Züge; Treffpunkt: Zug X = Anreise in 70 % Marsch, Fenster 3 Züge;
  Abschütteln 10 Züge. **Sund-Durchbruch bleibt bei 12 Zügen.**
- **Lauschposten**: Zielfeld 7–9 Hex Weg vom Start (mit der Reihenzahl skaliert), kein Flachwasser. Die stillen Züge
  müssen nicht hintereinander liegen.
- **Geleit**: Versorger (Rumpf 7; Sim: Radar 4, IR 3, Akustik 4, Magnetik 4, **Sicht 4**, Abstrahlung 1) startet auf dem
  Startfeld und fährt je Zug **bis 2 Hex auf der Spur des Schiffs**, höchstens bis ein Feld dahinter. Jeder Sensor würfelt
  einmal gegen das **auffälligere** Ziel (kleinster Bedarf); die Meldung trägt dessen Ort, die Schüsse gehen dorthin.
  Abwehr: eigene Nahbereichsabwehr **45 %** (Sim: 30 → 45); Fla-FK des Schiffs schützen ihn bei Warnzeit lang **oder
  normal** (Sim), wenn er höchstens 2 Hex entfernt ist. Täuschkörper schützen nur das Schiff, kein Ausweichen gegen
  Torpedos. Minen würfeln auch gegen ihn. Steht das Schiff am Ziel, wartet es dort (keine Bewegung mehr).
- **Minenlücke**: Eine Reihe im mittleren Drittel wird zur flachen Durchfahrt aus 2–4 Feldern (die übrigen Felder der Reihe
  Land); **alle bis auf eines** sind vermint. Der Lagebrief nennt die Lücke mit 60 % richtig, sonst ein Nachbarfeld (Marke
  „Lücke?“). Hilfen: Entmagnetisierung, Schleichfahrt und **Minenmeidesonar** (2 Punkte, Schiffe): bei Schleich- oder
  Marschfahrt Minen in Nachbarfeldern als Marke „Minen!“.
- **Geleitzug abfangen**: Geleitzug (2 Hex je Zug, Akustik 5) quert von West nach Ost oder umgekehrt (im Fjord die Rinne
  hinab); der Lagebrief nennt Feld und Zug, an dem er erwartet wird. Begleitschutz: die U-Jagd-Fregatte der Schwierigkeit.
- **Abschütteln**: Der Fühlungshalter muss nach **3 Zügen abdrehen** (Treibstoff), die Ablösung erscheint 3 Züge später am
  Rand (Sim; Entwurf: Kette 2 Züge auf 0 halten – unspielbar schwer).
- **Schwellenaufschlag je Mission** (Sim, + = schwerer zu finden): Lauschposten +1, Geleit +2, Minenlücke +1, Abfangen
  +2, Treffpunkt +1, Abschütteln +3, sonst 0.

### 15.3 Schauplätze und Kartengröße

Alle erfunden, Start am Südrand, Ziel Reihe 0, aus dem Seed erzeugt. Die Größe steht in `map.cols`/`map.rows`.

| Schauplatz | Bild | Größe | kürzester Weg | Schwelle |
|---|---|---|---|---|
| **Sund** (Kalvarsund) | wie bisher, zwei Landzungen | 9 × 13 | 15–19 | 0 |
| **Fjord** (Skarvfjord) | mäandernde, 2–3 Hex breite tiefe Rinne zwischen Felswänden, Seitenarme, flache Schwelle an der Mündung | 11 × 15 | 16–22 | 0 |
| **Inselkette** (Holmskär) | drei Inselriegel quer, Durchlässe (Engstellen), Flachwasser um die Inseln | 11 × 15 | 14–19 | −1 (Sim) |
| **Küste** (Brennvik) | Küste an einer Seite, offene See an der anderen, im Norden Mole mit 2 Hex breiter Einfahrt | 11 × 15 | 14–19 | 0 |
| **Offene See** (Grauwasser) | kaum Land (Sperrlinie: zwei lange Inseln mit 3 Hex breiter Enge) | 13 × 17 | 16–22 | 0 |

- **Größe nach Mission und Schiff**: Geleit mindestens 11 × 15; U-Boot 13 × 17 (im Sund 11 × 15). Der Wegbereich wächst
  mit der Reihenzahl.
- **Gültigkeitsprüfung** (`validateScenario`): Startfeld Wasser; Weg zum Ziel vorhanden; Zielfeld erreichbar (Lauschposten,
  Treffpunkt); Minenlücke angelegt; Geleitzug vorhanden; Landsensoren auf Land, gegnerisches U-Boot im Tiefwasser,
  Horchkette nicht im Flachwasser, Minen nur im Flachwasser; keine Bedrohung näher als 3 Hex am Start (außer Flugzeugen
  und Funkpeilung); Minen sperren außer in der Minenlücke nie alle Wege. Ungültige Lagen werden mit Unterseed `seed#n`
  neu erzeugt (deterministisch). Einheiten ohne passenden Ort (z. B. Küstenradar auf offener See) fallen weg.

### 15.4 Klügere Gegner und Gegner-Schnittstelle

Alle Entscheidungen der Gegenseite laufen über eine austauschbare Schnittstelle (Vorbereitung für einen menschlichen
Gegner): `enemyView(state)` liefert **nur gegnerisches Wissen** – eigene Einheiten (Ort, Munition, Fahrt), Kettenstände,
Meldungen und die letzten Ortungen je Seite, eigene Sensorergebnisse der letzten 3 Züge (auch Fehlmeldungen und
Frachter), Karte, Umwelt, Art des Gegners. Ein `EnemyController(view, rng, rules)` antwortet mit `EnemyOrders`:
Zielfeld je Einheit, aktives Sonar, Feuerverbot, Sensoren aus. Der Kern prüft jeden Befehl (Fahrt, Gelände; Flugzeuge
frei, U-Boote nur Tiefwasser) und verwirft Unerlaubtes. Feste Abläufe bleiben Regel, keine Entscheidung: Flugzeuge ab
ihrem Zug, Satelliten nur beim Überflug, Abdrehen des Fühlungshalters. Die eingebaute KI (`enemyAI`):

- **Vermuteter Ort** = letzte Ortung, um die beobachtete Fahrt (aus zwei Ortungen) weitergeschoben, höchstens 3 Züge.
- **Schnellboot, Zerstörer, U-Jagd-Fregatte**: mit frischer Ortung heran (Schnellboot bis 2 Hex, Zerstörer 3 bzw. gegen
  das U-Boot 1, Fregatte 1); ist die Spur bis zu 3 Züge alt, **sucht** es den vermuteten Ort ab und kreist dort; sonst
  Streife (die Fregatte an Engstellen). Gemessen wird der Wasserweg. Fregatte und Zerstörer senden **aktiv**, wenn der
  vermutete Ort in Reichweite liegt.
- **Seefernaufklärer**: ohne Wissen Streifen wie bisher; ab Kette 1 fliegt er zum vermuteten Ort, ab Kette 2 kreist er
  1 Hex daneben. **U-Jagd-Hubschrauber** springt zu einem Tauchpunkt neben dem vermuteten Ort, sonst an Engstellen.
- **U-Boot (Gegner)**: ohne Kontakt **lauert es an Engstellen** (Tiefwasser neben Engstellen oder der schmalsten Reihe des
  kürzesten Wegs), mit Kontakt nähert es sich.
- Die KI sieht nie die wahre Lage des Spielers.

### 15.5 Feldzug

- **5–8 Fahrten** (aus dem Seed oder gewählt), Schauplatz reihum ab einem Startwert, Mission je Fahrt aus den erlaubten,
  möglichst ohne Wiederholung; Schwierigkeit: erstes Drittel leicht, die letzte(n) Fahrt(en) schwer (ein Viertel, mind.
  eine), dazwischen normal.
- **Bleibt erhalten**: Rumpf, Fla-FK, Täuschkörper (U-Boot: Torpedos, Geräuschtäuschkörper), Ausrüstung. Feuer wird
  gelöscht, die Batterie geladen.
- **Werftpunkte** nach jeder Fahrt: 3 + 4 bei Erfolg + 1 (Lotse) bzw. 2 (Schatten). Kosten: 1 Rumpfpunkt = 1, 2 Fla-FK = 1,
  1 Täuschkörpersalve = 1, 2 Torpedos = 1, 1 Geräuschtäuschkörper = 1, Ausrüstung = ihre Punkte (an Bord höchstens 10;
  Ausbau ohne Erstattung). Übrige Punkte bleiben.
- **Ende**: nach der letzten Fahrt oder wenn das Schiff sinkt; gescheiterte Fahrten (Zeit, Versorger verloren) zählen
  ohne Erfolgspunkte. **Endwertung** = Summe der Fahrtwertungen + 200 je erfüllter Mission + 300, wenn das Schiff
  übersteht.

### 15.6 Auszeichnungen und Statistik

Reine Prüffunktionen über einem **Fahrtergebnis** (`summarizeResult`) und Bestwerte je Schiff/Schwierigkeit/Mission über
einer Liste von Ergebnissen. Nur Messbares:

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
| Geist | Abschütteln erfüllt ohne Treffer und ohne Abwehrmittel |

### 15.7 Eigenes U-Boot (dritte Schiffsklasse)

**Rumpf 5, 3 KP, Höchstfahrt 3 Hex.** Statt der Abstrahlungslogik zählt die **Tiefe** (jeden Zug wählbar):

| Tiefe | Radar | Sicht | IR | Akustik | Magnetik | Abstrahlung | eigene Sensoren |
|---|---|---|---|---|---|---|---|
| **Aufgetaucht** | 4 | 3 | 3 | 4 (Diesel) | 3 | nach Haltung (frei möglich) | Radar, Ausguck, ESM, Sonar (3 Hex) |
| **Sehrohrtiefe** | 1 (Mast) | 1 | 1 | **3** | 3 | 1 (still) | Sehrohr (Sicht 2), ESM, Sonar |
| **Tief** | – | – | – | **3** | 3 | – | nur Sonar |

„–“ = nicht erfassbar. **Sim:** Akustik getaucht 2 → 3 – sonst liegt sie mit Beschichtung schon bei Marschfahrt am
Skalenboden, und Fahrt, Tiefe und Schicht machen keinen Unterschied. Fahrt wirkt auf Akustik wie bei Schiffen
(Schleich −1, Äußerste +2), auf Radar/Sicht/IR nur aufgetaucht. **Tiefenwechsel kostet 1 Hex je Stufe**. **Tief nur
über Tiefwasser und Engstelle.** Getaucht ist Abstrahlung immer still. Kein Störsender, Geschütz, Hubschrauber.

- **Batterie 20**: getaucht je Zug Schleich 1 / Marsch 2 / Äußerste 4 (liegen = 1). Aufgetaucht lädt der Diesel 6.
  **Schnorcheln** (1 KP, nur Sehrohrtiefe) lädt 6, dafür Akustik +2, Radar +1, IR +1. Ein Befehl, der die Batterie unter 0
  brächte, ist ungültig: **leere Batterie = auftauchen oder schnorcheln**.
- **Sprungschicht**: je Fahrt mit der Wahrscheinlichkeit des Schauplatzes (Sund 55 %, Fjord 80 %, Inselkette 35 %, Küste
  55 %, Offene See 60 %), steht im Lagebrief. Unter ihr (Tief) **Akustik −2 gegen Überwasser-Sonar** (Fregatte, Zerstörer).
- **Gegner gegen das U-Boot** (melden an die Küste, eine gemeinsame Kette):

| Gegner | Sensor (Signatur, Reichweite) | Waffe |
|---|---|---|
| Küstenradar, Fischer, Schnellboot | wie bisher, nur gegen Aufgetaucht/Mast | Schnellboot: Flugkörper nur gegen Aufgetaucht |
| Flugkörperbatterie (Sim: neu in der U-Boot-Liste) | – | Flugkörper nur gegen Aufgetaucht |
| Peilstation | Abstrahlung | – |
| Seefernaufklärer | Radar/Sicht 4, **Sonarbojen** Akustik 2 (−1), **MAD** Magnetik 1 (−2); Bojen und MAD nur auf einen Verdacht (Ortung der Seite ≤ 2 Züge alt) – Sim | Leichttorpedo (2 Hex) |
| U-Jagd-Hubschrauber (ab Zug 2) | **Tauchsonar** Akustik 3, Radar/Sicht 3, springt bis 4 Hex | Leichttorpedo (**2 Hex**, Sim: 1 → 2) |
| U-Jagd-Fregatte | Passivsonar Akustik 4 (Schicht wirkt), Radar/Sicht 4; **Aktivsonar** 4 Hex mit Wert nach Tiefe (Sim): aufgetaucht 5, Sehrohr 4, Tief 3, unter Schicht 1 – verrät sich (Marke und Meldung beim Spieler bis 8 Hex) | Schwergewichtstorpedo / Wasserbomben (3 Hex) |
| Horchkette | Akustik 2 um jedes ihrer 3 Felder am Meeresboden (Schicht wirkt nicht) | – |
| Minenfeld | Magnetik/Akustik wie bisher | Mine |

  Gegen das U-Boot teilt die U-Jagd die Feuerlösung: ist der zugewiesene Schütze außer Reichweite, schießt ein anderer
  in Reichweite (Sim; gegen Schiffe bleibt Stufe 2).
- **Abwehr gegen Torpedos**: Ausweichen bei Äußerster Fahrt **nur getaucht** 30 %, **Geräuschtäuschkörper** +35 % (Sim:
  40 → 35; je Angriff einer), **Wechsel durch die Schicht** in diesem Zug +30 %, höchstens 90 %. Schaden (Sim):
  Leichttorpedo **4**, Schwergewichtstorpedo/Wasserbomben **5**, Mine 4, Flugkörper 3.
- **Eigener Torpedo** (2 KP, Vorrat 6): auf eine eigene Ortung (Sonar, Sehrohr, Radar) eines Überwasserziels (Schnellboot,
  Fregatte, Zerstörer, Geleitzug) aus dem letzten Zug, höchstens 3 Hex; Treffer 70 % (Fregatte/Zerstörer 55 %).
  **Verrät den Ort**: Akustik +2 in diesem Zug, die Küste erhält sofort eine Ortung (Kette mind. 2, mit Schütze 3).
- **Eigenes Sonar**: hört Überwasserschiffe bis 4 Hex (aufgetaucht 3, Schleppantenne +2), bei Äußerster Fahrt taub;
  aktives Sonar des Gegners bis 8 Hex.
- **Ausrüstung U-Boot** (10 Punkte): Schallschluckende Beschichtung (Akustik −1, 3), Zusatzbatterie (+8, 3),
  Geräuschtäuschkörper (+3, 2), Zusätzliche Torpedos (+3, 1), Radararmer Schnorchel (ohne Radar-/IR-Aufschlag, 2),
  Entmagnetisierungsanlage (2), Schleppantenne (Sonar +2 Hex, 2).
- **Missionen**: Durchbruch, Lauschposten, Minenlücke, Geleitzug abfangen; auf offener See Sperrlinie, Treffpunkt,
  Abschütteln. Geleit ist ausgeschlossen. Kette, Wertung und Nachbesprechung gelten unverändert. **Schwelle +1** gegen
  das U-Boot (Sim).

### 15.8 Offene See (Schauplatz „Grauwasser“)

- **Maßstab**: ein Zug sind **einige Stunden**, ein Hex viele Seemeilen. Fast kein Land: **Deckung statt Land**.
- **Regenschauer** (3, Radius 1) ziehen je Zug 1 Hex (am Rand kommen sie auf der anderen Seite wieder): im Schauer Radar
  −1, Sicht −2, IR −1, eigene Sichtweite −1.
- **Schifffahrtsweg** (2 Reihen) mit 4 **Frachtern**, die je Zug 1 Hex ost- bzw. westwärts fahren. Im Umkreis von 1 Hex
  (Frachterschatten) Radar −1, Sicht −1, Akustik −1. Frachter sind für den Gegner **Ziele wie das Schiff**: würfelt ein
  Sensor gegen einen Frachter erfolgreich, wird er in 50 % der Fälle als Handelsschiff erkannt, sonst als Kontakt gemeldet
  – die Kette folgt dann dem falschen Ort, Schüsse gehen daneben.
- **Schallbereiche** (3, Radius 2): gut tragend Akustik +1, schlecht tragend −1. Sprungschicht wie 15.7.
- Alles davon kennt der Spieler (Wetterkarte, `state.cover`).
- **Gegnerkatalog** (neue Gegner sind Varianten mit altem Anzeigetyp): **Aufklärungssatellit** mit bekanntem Überflugplan
  (3 Überflüge; Streifen = mittlere Spalte ±1 über alle Reihen; Radar/Optik; steht im Lagebrief); **Seefernaufklärer** mit
  großem Radius (Radar/Sicht 6, 6 Hex je Zug); **Verband** aus **Zerstörer** (Radar 6, Sicht 4, Bugsonar 4; Flugkörper
  6 Hex, Salve 4, 3 Salven; gegen das getauchte U-Boot Torpedo 3 Hex, gegen Aufgetaucht Flugkörper – Sim) und seinem **Bordhubschrauber**; **U-Boot-Streife**;
  **Funkpeilung** auf große Entfernung (20 Hex, Entfernung zählt ¼, **nur bei freier Abstrahlung**; ab Abstrahlung 5 mit
  Ort); **Handelsschiffe** als unzuverlässige Melder (Sicht 3, Fehlmeldungen wie der Fischer); Horchkette in der Sperrlinie.

| Schwierigkeit | gegen Schiffe | gegen das U-Boot |
|---|---|---|
| Leicht | Satellit, Aufklärer, Funkpeilung, Handel (+ Zerstörer oder Handel) | Satellit, Aufklärer, Zerstörer (+ Handel oder U-Boot) |
| Normal | dazu Zerstörer (+ U-Boot, Aufklärer oder Handel) | dazu U-Boot (+ Aufklärer, Handel oder Horchkette) |
| Schwer | 2 Satelliten, Zerstörer, U-Boot (+ Aufklärer, Zerstörer oder U-Boot) | 2 Aufklärer, 2 U-Boote (+ Zerstörer oder Horchkette) |

  Sperrlinie fügt Horchkette und ein (Normal/Schwer zwei) U-Boot(e) hinzu.

### 15.9 Spielersicht für die Oberfläche

- `Message.event` (optional): dasselbe wie der Meldungstext strukturiert – `art` (peilung, verfolgung, feuerleitung,
  funkspruch, anflug, torpedo, mine, wetter, sichtung, sonar, aktivsonar, eigener_schuss, auftrag, kette), `zug`, und
  wo bekannt `quelle`, `peilung` (wie gemeldet, mit Peilfehler), `hex`, `entfernung`, `kette`, `ok`. Nur Spielerwissen.
- `AttackRecord.detail` (optional): Anzahl, Warnzeit, je Flugkörper Fla/Täuschkörper/Nahbereich/Treffer (null = Stufe
  nicht eingesetzt), Torpedo-Abwehrchance, Fehlziel, Treffer, Schaden, Ziel.
- Meldungstexte der Stufe 2 bleiben unverändert.
