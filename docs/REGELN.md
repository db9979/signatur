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
| Mine | −3 (0.6.0, Spieltest; vorher −4: Korvette 6 → 2 und sofort nur Schleichfahrt); eigenes U-Boot weiter −4 |

Jeder Treffer: **Feuer an Bord** (IR +2, Sicht +1) bis zur Brandbekämpfung (2 KP). Rumpf ≤ ⅓: Höchstfahrt
Schleich. Rumpf 0: gesunken.

**Minen fair (0.6.0):** Minen liegen nur im Flachwasser (auf der Karte gekennzeichnet). Nach einem Minentreffer gelten
die flachen Nachbarfelder als vermint – Marke „Minen?“ (`Mark.verdacht`, Quelle `mine`) und Meldung (`event.art`
„mine“, `quelle` „Minenverdacht“, `hex`). Der Lagebrief verschweigt und erfindet **nie** Minenfelder (seine Fehler
betreffen andere Einheiten). Der Minentreffer trägt `AttackRecord.detail` mit `schaden`.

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
  Abwehrmittel 5. Rang: Schatten / Lotse / Kommandant / Entdeckt / **Zu spät** (0.6.0: Zeit abgelaufen) / Versenkt.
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

### 11.4 Ergebnis der Simulation (Stufe 3, Nachstimmung, 29.11.2026)

Aufruf wie 11.3; die Tabellen sind parallel je Feld gerechnet (gleiche Seeds `sim-0 …` wie `simulate3.ts`), **vorher mit
500, nachher mit 1000 Seeds je Feld** (Feldzug 500 bzw. 1000 Feldzüge). Ergebnisdatei: `sim/ergebnis-stufe3.txt`.
Werte: **Erfolg in % Rennfahrer / Vorsichtiger / Kluger**; Ziele wie 11.3, Feldzug: Kluger übersteht 30–45 %,
Vorsichtiger 15–25 %. „Vorher“ ist der Stand von 11.3, vollständig neu gerechnet (auch das U-Boot auf offener See).

**Spielweise „Kluger“ verbessert** (er nutzte die Regeln nicht wirklich; nur Spielerwissen):
- *Offene See* (`sim/strategies-offen.ts`): Abstrahlung **begrenzt** statt still (dort hört nur die Funkpeilung ab 5, und
  die Warnzeit bleibt „normal“ statt „kurz“), keine IR-Unterdrückung. Jeder mögliche Zug wird nach den erwarteten Ortungen
  am Zielfeld bewertet: Deckung **nach dem Ziehen** (Regenschauer, Frachterschatten, Schallbereiche), Satelliten-Überflugplan
  aus dem Lagebrief, jüngste Sichtungen (Zerstörer, U-Boot, Handel, Horchkette), Flugzeuge als Flächensuche. Treffpunkt und
  Abschütteln ganz nach dieser Bewertung (vorher prüfte die Vorschau Varianten-Gegner gar nicht), Sperrlinie und Geleit
  wie bisher mit Weg-Kosten plus dieser Bewertung.
- *Minenlücke*: fährt zum Lückenfeld des Lagebriefs („Lücke?“), quert die Lückenreihe nur dort, nie über eine geortete Mine;
  Korvette und U-Boot rüsten für diese Mission um (Korvette Minenmeidesonar statt Täuschkörper, erst neben die Lücke und
  horchen; U-Boot Entmagnetisierung statt Schnorchel, Lücke schleichend und entmagnetisiert anlaufen). Die Fregatte
  (Rumpf 8) behält ihre Täuschkörper.
- *U-Boot*: **Geleitzug abfangen** pünktlich zum erwarteten Zug am Treffpunkt, dort getaucht horchen (nie Äußerste in
  Hörweite – taub), Rückweg zum Rand in die Zeitrechnung; **Schuss und sofort absetzen** (2 Hex, möglichst tief).
  **Abschütteln**: tief und schleichend weg vom Aufklärer und von der Horchkette.
- *Feldzug*: die Werft gibt übrige Punkte ganz aus (vorher verfielen sie oberhalb von 2 + 2).

**Geänderte Zahlen und Regeln** (Code mit „Sim:“, Endwerte in Abschnitt 15):
- **Fjord** (Schiffe, ab Normal): eines der Küstenradare wird zur zweiten Peilstation; **Peilstation** im Fjord und an der
  **Küste** am Ufer mit dem freiesten Blick über das Fahrwasser (`placement.ts`). Trifft vor allem das freie Radar des
  Rennfahrers; die Schwelle allein konnte das nicht (Fjord +1 hob alle zugleich: Vorsichtiger 64, Kluger 92).
- **Minenlücke**: die Lücke ist immer von Süd nach Nord direkt befahrbar (`mission.ts`; vorher lag in manchen Karten das
  einzige Lückenfeld so, dass der Weg über ein vermintes Nachbarfeld führte).
- **Geleitzug abfangen**, Inselkette: Route zwischen dem ersten und zweiten Riegel (Tiefwasser) statt dicht an den Inseln
  – Kluger 6 → 72 % (zusammen mit der besseren Spielweise); gesperrt werden musste die Mission nicht.
- **Einzelaufschläge** auf die Schwelle (`thresholdMod.special`): Schiffe Inselkette/Lauschposten +1; U-Boot Offene
  See/Abschütteln +1, Sund/Abfangen −1, Fjord/Abfangen −1, Offene See/Treffpunkt −1.
- **Offene See gegen Schiffe, Leicht**: Zerstörer in jeder zweiten Lage (Zusatz-Liste nur „Zerstörer“, vorher jede vierte):
  ohne Zerstörer gab es keinen Schützen (Rennfahrer Geleit/Sperrlinie 82–86 %).
- **Offene See gegen das U-Boot**: Funkpeilung in jeder Schwierigkeit (hört nur das aufgetauchte Boot mit freiem Radar);
  Sperrlinie ab Normal mit zweitem Zerstörer (samt Hubschrauber). Rennfahrer Sperrlinie 52 → 29 %, Treffpunkt 34 → 19 %.
- **Feldzug 4–6 Fahrten** (vorher 5–8). Überstehen ist ein Produkt über alle Fahrten; Werftpunkte waren nie der Engpass
  (3 → 5 Grundpunkte änderte nichts – wer getroffen wird, sinkt meist sofort). Mit 5–8 Fahrten lag der Vorsichtige bei
  10–12 %, mit 4–6 im Ziel.
- Geprüft und verworfen: Fjord-Engstellen häufiger (0,3 → 0,7, kaum Wirkung), U-Boot Offene See −1/−3 (trennt die
  Spielweisen nicht), U-Boot Sund +1 (Vorsichtiger 52 → 80).
- Stufe 2 (Sund/Durchbruch, Korvette und Fregatte) ist von keiner Änderung berührt (gleiche Karten, Gegner und Spielweise):
  13/51/79 und 17/52/76 bei 1000 Seeds.


**Korvette, Normal** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 12/51/78 → **13/51/79** | 28/47/86 → **19/53/89** | 22/54/83 → **21/52/82** | 24/65/84 → **15/57/81** | – |
| lauschposten | 0/60/76 → **0/60/78** | 0/64/79 → **0/73/84** | 0/35/57 → **0/62/78** | 0/65/84 → **0/56/83** | – |
| geleit | 18/50/84 → **18/50/81** | 15/49/68 → **8/61/83** | 21/52/74 → **20/51/75** | 28/60/78 → **17/57/76** | 20/51/57 → **20/50/70** |
| minenluecke | 8/45/70 → **13/51/85** | 10/34/63 → **10/54/90** | 10/40/62 → **16/49/80** | 16/55/74 → **9/50/86** | – |
| sperrlinie | – | – | – | – | 29/48/73 → **30/51/76** |
| treffpunkt | – | – | – | – | 3/72/72 → **2/74/76** |
| abschuetteln | – | – | – | – | 12/65/60 → **14/65/74** |

**Fregatte, Normal** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 16/52/75 → **17/52/76** | 31/47/83 → **23/54/88** | 25/58/80 → **24/55/80** | 32/63/81 → **25/55/81** | – |
| lauschposten | 0/50/69 → **0/50/70** | 0/59/72 → **0/69/80** | 0/33/48 → **0/53/67** | 0/56/75 → **0/49/74** | – |
| geleit | 21/62/79 → **22/62/79** | 22/57/64 → **12/68/80** | 30/62/74 → **31/61/74** | 35/74/81 → **22/69/75** | 27/60/52 → **29/61/75** |
| minenluecke | 18/58/83 → **22/61/85** | 21/52/84 → **16/66/92** | 20/62/84 → **25/65/80** | 28/72/87 → **18/70/87** | – |
| sperrlinie | – | – | – | – | 40/52/78 → **38/54/79** |
| treffpunkt | – | – | – | – | 4/66/60 → **3/67/71** |
| abschuetteln | – | – | – | – | 7/57/45 → **9/57/70** |

**U-Boot, Normal** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 7/52/65 → **6/53/66** | 17/70/84 → **13/69/85** | 19/81/76 → **18/80/76** | 27/73/84 → **18/68/86** | – |
| lauschposten | 0/73/76 → **0/75/75** | 0/83/84 → **0/84/81** | 0/66/67 → **0/66/66** | 0/67/92 → **0/64/91** | – |
| minenluecke | 3/51/48 → **5/56/70** | 4/52/38 → **6/68/76** | 9/74/63 → **11/77/75** | 12/68/55 → **7/66/71** | – |
| abfangen | 22/71/43 → **17/59/73** | 21/70/77 → **10/59/86** | 15/51/6 → **20/59/72** | 35/54/28 → **31/56/74** | – |
| sperrlinie | – | – | – | – | 52/80/84 → **29/76/84** |
| treffpunkt | – | – | – | – | 34/81/87 → **19/72/85** |
| abschuetteln | – | – | – | – | 11/49/37 → **5/70/68** |

**Leicht und Schwer, nachher** (in Klammern vorher):

**Korvette, Leicht**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 41/84/96 (39/83/96) | 43/81/98 (63/85/99) | 46/82/97 (46/82/97) | 33/87/98 (57/92/99) | – |
| lauschposten | 0/90/97 (0/91/96) | 0/92/96 (0/93/97) | 0/89/97 (0/74/89) | 0/87/96 (0/93/97) | – |
| geleit | 54/88/98 (54/88/97) | 33/87/97 (54/88/98) | 46/82/96 (50/82/95) | 38/87/97 (61/90/98) | 66/86/94 (83/94/94) |
| minenluecke | 39/77/97 (34/70/82) | 30/73/97 (31/62/76) | 39/76/94 (33/74/81) | 29/76/96 (42/77/87) | – |
| sperrlinie | – | – | – | – | 67/84/93 (82/89/94) |
| treffpunkt | – | – | – | – | 23/91/94 (32/96/96) |
| abschuetteln | – | – | – | – | 60/95/95 (68/96/95) |

**Fregatte, Leicht**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 46/84/97 (45/83/97) | 49/81/98 (66/84/98) | 51/85/98 (52/85/98) | 45/87/98 (65/92/98) | – |
| lauschposten | 0/85/95 (0/86/95) | 0/88/95 (0/92/97) | 0/86/95 (0/71/85) | 0/82/95 (0/83/96) | – |
| geleit | 59/91/97 (59/91/98) | 39/89/96 (57/91/96) | 54/87/96 (55/88/95) | 46/91/97 (64/94/98) | 71/89/94 (86/94/93) |
| minenluecke | 53/86/99 (50/86/96) | 48/86/98 (56/82/93) | 56/92/96 (56/92/98) | 48/94/97 (65/96/96) | – |
| sperrlinie | – | – | – | – | 72/85/94 (84/90/96) |
| treffpunkt | – | – | – | – | 22/85/89 (30/91/92) |
| abschuetteln | – | – | – | – | 55/93/96 (64/95/94) |

**U-Boot, Leicht**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 24/91/93 (24/89/93) | 32/93/98 (38/95/97) | 41/96/95 (42/96/96) | 26/89/98 (40/90/99) | – |
| lauschposten | 0/96/95 (0/96/96) | 0/97/96 (0/97/98) | 0/94/92 (0/94/93) | 0/90/99 (0/90/99) | – |
| minenluecke | 21/71/86 (16/63/55) | 24/83/87 (19/70/42) | 33/92/85 (28/92/71) | 14/85/81 (21/85/65) | – |
| abfangen | 31/76/89 (41/80/46) | 27/74/91 (45/78/81) | 40/68/79 (36/56/7) | 43/63/80 (47/64/27) | – |
| sperrlinie | – | – | – | – | 36/85/87 (59/87/87) |
| treffpunkt | – | – | – | – | 24/82/92 (47/83/96) |
| abschuetteln | – | – | – | – | 18/92/91 (30/76/63) |

**Korvette, Schwer**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 6/22/50 (6/21/51) | 12/19/67 (16/16/57) | 10/27/62 (10/29/60) | 8/24/48 (10/30/57) | – |
| lauschposten | 0/26/44 (0/26/43) | 0/37/57 (0/31/49) | 0/23/46 (0/10/27) | 0/22/50 (0/25/51) | – |
| geleit | 7/21/48 (7/21/47) | 3/22/43 (3/16/33) | 11/24/41 (11/25/41) | 6/26/40 (12/33/43) | 16/34/48 (16/37/37) |
| minenluecke | 5/24/58 (4/20/47) | 6/20/68 (3/12/39) | 7/26/52 (5/21/39) | 4/27/54 (6/30/50) | – |
| sperrlinie | – | – | – | – | 31/39/64 (33/38/66) |
| treffpunkt | – | – | – | – | 1/49/61 (1/47/58) |
| abschuetteln | – | – | – | – | 3/32/42 (3/34/25) |

**Fregatte, Schwer**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 9/25/46 (9/25/48) | 14/22/70 (21/20/64) | 13/32/62 (14/34/63) | 16/28/52 (21/34/59) | – |
| lauschposten | 0/23/37 (0/23/36) | 0/37/53 (0/31/41) | 0/20/35 (0/11/19) | 0/21/44 (0/24/46) | – |
| geleit | 11/33/47 (12/33/48) | 5/31/43 (8/26/33) | 18/34/47 (20/33/46) | 10/36/41 (16/38/47) | 23/43/56 (24/47/37) |
| minenluecke | 8/33/59 (8/30/61) | 10/28/72 (9/20/62) | 11/35/54 (10/32/57) | 9/37/60 (12/43/62) | – |
| sperrlinie | – | – | – | – | 38/45/71 (40/45/69) |
| treffpunkt | – | – | – | – | 1/46/60 (2/43/50) |
| abschuetteln | – | – | – | – | 2/24/39 (1/26/16) |

**U-Boot, Schwer**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 2/21/40 (2/21/38) | 9/40/66 (4/39/62) | 11/49/50 (12/51/53) | 13/47/69 (20/49/68) | – |
| lauschposten | 0/40/41 (0/40/41) | 0/52/54 (0/54/56) | 0/25/28 (0/24/28) | 0/31/78 (0/35/79) | – |
| minenluecke | 2/25/40 (1/22/28) | 3/39/51 (2/31/32) | 6/48/50 (3/45/41) | 4/41/55 (7/45/43) | – |
| abfangen | 10/36/50 (12/50/36) | 3/37/77 (7/56/69) | 10/41/57 (8/36/4) | 22/43/64 (26/44/24) | – |
| sperrlinie | – | – | – | – | 30/76/82 (45/77/78) |
| treffpunkt | – | – | – | – | 18/67/75 (26/71/79) |
| abschuetteln | – | – | – | – | 0/35/34 (1/16/10) |

**Feldzug** (Anteil, der den Feldzug übersteht; vorher 500 Feldzüge bei 5–8 Fahrten, nachher 1000 bei 4–6):

| Schiff | Rennfahrer | Vorsichtiger | Kluger | Ø Fahrten (V / K) |
|---|---|---|---|---|
| Korvette | 0 → 0 % | 10 → **16 %** | 34 → **47 %** | 3,5 / 4,5 |
| Fregatte | 0 → 1 % | 13 → **17 %** | 35 → **48 %** | 3,6 / 4,4 |
| U-Boot | 0 → 0 % | 18 → **19 %** | 33 → **39 %** | 3,6 / 4,2 |

**Abweichungen (offen, begründet):**
- **Feldzug**: Kluger der Schiffe 47–48 % knapp über 45. Weniger Fahrten heben den Klugen mit; 5–7 Fahrten ließen den
  Vorsichtigen bei 12–14 %. Den Vorsichtigen zu treffen war wichtiger.
- **Rennfahrer über 20 %** (Normal): Sperrlinie 30/38 (U-Boot 29), vor allem die Fregatte (Inselkette 24–31, Küste 22–25,
  Fjord-Durchbruch 23, Sund Geleit/Minenlücke 22, Offene See Geleit 29), Korvette Inselkette 20–21, U-Boot Abfangen Küste
  31. Der Rennfahrer lebt davon, dass gegnerische Schüsse auf einen veralteten Ort gehen (Weg von 3 Hex, Fehlziel ab 2 Hex
  Abstand – etwa die Hälfte der Angriffe auf das aufgetauchte U-Boot an der Sperrlinie ging daneben). Das zu ändern träfe alle Spielweisen; nur Gegnerzusammenstellung und Platzierung wurden genutzt.
- **Fjord**: Kluger 88–89 % (Schwer 67–70) über dem Ziel – der Vorsichtige liegt nur knapp im Ziel (51–54), jede
  Erleichterung für ihn hebt den Klugen mit. Fjord/Minenlücke Kluger 90–92 aus demselben Grund.
- **Offene See, Schiffe**: Treffpunkt Vorsichtiger 67–74 über, Kluger 71–76 knapp unter dem Ziel; der Treffpunkt zwingt
  beide zum Stillliegen am selben Feld, die Wahl des Zugs bringt nur wenig. Sperrlinie Vorsichtiger 51–54, Kluger 76–79 im
  Ziel; Abschütteln Kluger 70–74.
- **U-Boot**: Sund/Durchbruch Kluger 66 (Flachwasser, kaum „Tief“; Sund +1 sprang den Vorsichtigen auf 80). Inselkette:
  Vorsichtiger ≥ Kluger (Durchbruch 80/76, Lauschposten 66/66) – Tiefenwechsel kosten dort mehr, als „Tief“ bringt.
  Minenlücke Kluger 70–76. **Abschütteln** 70/68: Frachter-Fehlkontakte halten die Kette am Leben, gerade wenn das Boot
  tief und unsichtbar ist (die Sensoren würfeln dann gegen Frachter) – das liegt nicht in der Hand des Spielers.
  Sperrlinie Vorsichtiger 76 und Treffpunkt 72 über 65.
- **Lauschposten Fregatte** (Sund, Inselkette, Küste) Kluger 67–74: die große Fregatte (Radar 4) fällt beim Stillliegen auf.
- **Schwer**: Lauschposten (Sund, Inselkette) und Geleit Kluger 35–48 unter 45; Fjord, Küste/Lauschposten (U-Boot 78)
  und offene See (Sperrlinie 64–82, Treffpunkt U-Boot 75) darüber. Schwer folgt den Normal-Abweichungen.
- **Leicht**: Rennfahrer überall ≤ 72 (Fregatte Sperrlinie 72); Kluger unter 90 bei Fregatte Treffpunkt 89, U-Boot
  Minenlücke 81–87, Abfangen Inselkette/Küste 79–80, Sperrlinie 87.

### 11.5 Ergebnis der Simulation (0.6.0: Ereignisse, Schnellfahrt, Spieltest, Laufbahn, 29.11.2026)

Aufruf: `node sim/simulate060.ts --seeds 1000 --diff alle --art ereignisse` (bzw. `--art schnell`, `--art ohne`),
parallel auf 15 Prozessen, gleiche Seeds `sim-0 …` wie 11.4; feste Haltungen `node sim/haltung.ts`, Laufbahn
`node sim/laufbahn.ts`. Ergebnisdatei: `sim/ergebnis-060.txt`. Die Spielweisen kennen weder Nebenziele noch Notrufe
(Nebenziele zählen nicht zum Erfolg); bei einem Ausfall passt `fitOrders` ihre Befehle an.

- **Ohne Ereignisse** waren alle Fahrten vor den Spieltest-Änderungen bitgleich zu 11.4 (geprüft: alle Normal-Felder,
  1000 Seeds) – die Ereignisse ziehen aus einem eigenen Unterseed. Die Tabellen unten enthalten Ereignisse **und** die
  Spieltest-Änderungen.
- **Mit Ereignissen**: **67 %** der Fahrten haben mindestens ein Ereignis, **Ø 0,83** je Fahrt (Schnellfahrt 60 %, Ø 0,60).
  Die Zielquoten bleiben: Abweichungen zu 11.4 meist ±2 Punkte (neuer Befehl +1 Zug gleicht den Umweg aus, die
  Verstärkung kommt spät, Wetter und Ausfälle sind angekündigt).
- **Spieltest-Änderungen** (Abschnitt 20) wirken sichtbar an zwei Stellen: **Minenlücke, Korvette** (Mine 4 → 3: der
  Treffer lähmt nicht mehr) Vorsichtiger 49–54 → 61–71 %, Kluger unverändert; **Leicht mit Schiffen** (Schwelle −1)
  Vorsichtiger ≈ −12 Punkte, Rennfahrer ≈ −10, Kluger ≈ −3.
- Das U-Boot behält Minenschaden 4 (mit 3 stieg dort der Vorsichtige auf 72–89 %).

**Korvette, Normal** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 13/51/79 → **14/52/80** | 19/53/89 → **19/53/90** | 21/52/82 → **21/51/82** | 15/57/81 → **14/57/83** | – |
| lauschposten | 0/60/78 → **0/60/77** | 0/73/84 → **0/73/86** | 0/62/78 → **0/62/80** | **0/56/83** | – |
| geleit | 18/50/81 → **18/50/82** | 8/61/83 → **8/59/83** | 20/51/75 → **20/50/74** | 17/57/76 → **18/58/78** | 20/50/70 → **22/50/70** |
| minenluecke | 13/51/85 → **19/61/85** | 10/54/90 → **14/67/91** | 16/49/80 → **22/62/79** | 9/50/86 → **14/71/86** | – |
| sperrlinie | – | – | – | – | 30/51/76 → **29/50/75** |
| treffpunkt | – | – | – | – | 2/74/76 → **3/74/74** |
| abschuetteln | – | – | – | – | 14/65/74 → **14/63/75** |

**Fregatte, Normal** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | **17/52/76** | 23/54/88 → **22/52/89** | 24/55/80 → **24/55/79** | 25/55/81 → **24/55/81** | – |
| lauschposten | 0/50/70 → **0/50/69** | **0/69/80** | 0/53/67 → **0/54/68** | **0/49/74** | – |
| geleit | 22/62/79 → **22/61/80** | 12/68/80 → **11/66/80** | 31/61/74 → **32/62/75** | 22/69/75 → **23/70/75** | 29/61/75 → **31/60/72** |
| minenluecke | 22/61/85 → **23/61/82** | 16/66/92 → **16/64/91** | 25/65/80 → **24/64/74** | 18/70/87 → **19/69/85** | – |
| sperrlinie | – | – | – | – | 38/54/79 → **37/53/78** |
| treffpunkt | – | – | – | – | 3/67/71 → **3/64/71** |
| abschuetteln | – | – | – | – | 9/57/70 → **10/58/70** |

**U-Boot, Normal** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 6/53/66 → **5/53/65** | 13/69/85 → **12/68/83** | 18/80/76 → **17/78/75** | 18/68/86 → **16/67/84** | – |
| lauschposten | 0/75/75 → **0/75/76** | 0/84/81 → **0/84/82** | 0/66/66 → **0/65/64** | 0/64/91 → **0/65/91** | – |
| minenluecke | 5/56/70 → **5/55/69** | 6/68/76 → **6/67/74** | 11/77/75 → **11/75/74** | 7/66/71 → **6/66/70** | – |
| abfangen | 17/59/73 → **16/58/73** | **10/59/86** | 20/59/72 → **18/57/71** | 31/56/74 → **29/56/74** | – |
| sperrlinie | – | – | – | – | 29/76/84 → **26/75/84** |
| treffpunkt | – | – | – | – | 19/72/85 → **19/70/84** |
| abschuetteln | – | – | – | – | 5/70/68 → **5/69/68** |

**Korvette, Leicht** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 41/84/96 → **31/71/94** | 43/81/98 → **33/65/98** | 46/82/97 → **40/72/96** | 33/87/98 → **25/73/95** | – |
| lauschposten | 0/90/97 → **0/77/91** | 0/92/96 → **0/80/90** | 0/89/97 → **0/77/91** | 0/87/96 → **0/71/92** | – |
| geleit | 54/88/98 → **38/73/96** | 33/87/97 → **22/69/91** | 46/82/96 → **35/68/92** | 38/87/97 → **28/75/93** | 66/86/94 → **62/77/87** |
| minenluecke | 39/77/97 → **39/79/95** | 30/73/97 → **33/74/96** | 39/76/94 → **42/81/90** | 29/76/96 → **28/85/93** | – |
| sperrlinie | – | – | – | – | 67/84/93 → **64/75/89** |
| treffpunkt | – | – | – | – | 23/91/94 → **11/87/87** |
| abschuetteln | – | – | – | – | 60/95/95 → **34/86/89** |

**Fregatte, Leicht** (vorher → nachher)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 46/84/97 → **37/72/94** | 49/81/98 → **43/66/96** | 51/85/98 → **44/72/94** | 45/87/98 → **35/73/94** | – |
| lauschposten | 0/85/95 → **0/74/88** | 0/88/95 → **0/78/87** | 0/86/95 → **0/72/86** | 0/82/95 → **0/64/87** | – |
| geleit | 59/91/97 → **45/80/95** | 39/89/96 → **31/73/92** | 54/87/96 → **44/78/92** | 46/91/97 → **36/81/94** | 71/89/94 → **67/83/88** |
| minenluecke | 53/86/99 → **42/80/95** | 48/86/98 → **38/73/95** | 56/92/96 → **46/80/86** | 48/94/97 → **35/84/93** | – |
| sperrlinie | – | – | – | – | 72/85/94 → **70/77/92** |
| treffpunkt | – | – | – | – | 22/85/89 → **9/80/84** |
| abschuetteln | – | – | – | – | 55/93/96 → **30/82/87** |

Leicht/Schwer aller Schiffe und das U-Boot Leicht/Schwer stehen vollständig in `sim/ergebnis-060.txt`; U-Boot und
Schwer weichen höchstens ±3 Punkte von 11.4 ab (Ausnahme Korvette Minenlücke Schwer, Vorsichtiger +5 bis +10).

**Schnellfahrt** (500 Seeds je Feld, mit Ereignissen; Schwelle −2 und Aufschläge aus Abschnitt 18, Bedrohungen je
Schwierigkeit 3 / 3–4 / 4 mit 1 / 1 / 2 Schützen). Erste Versuche: ohne Schwellenaufschlag Vorsichtiger 60–95 %, Kluger
76–100 %; Schwer war leichter als Normal (gleich viele, zufällig gekürzte Gegner); Sperrlinie Rennfahrer 82–100 %
(auf 7 Spalten zu kurz) – sie ist in der Schnellfahrt gesperrt.

**Korvette, Normal**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 29/56/88 | 46/56/87 | 35/57/78 | 23/59/81 | – |
| lauschposten | 0/83/92 | 0/50/63 | 0/65/77 | 0/57/76 | – |
| geleit | 31/70/85 | 13/52/78 | 29/57/77 | 20/63/84 | 6/70/83 |
| minenluecke | 29/58/82 | 30/56/80 | 31/60/68 | 16/63/72 | – |
| treffpunkt | – | – | – | – | 0/79/78 |
| abschuetteln | – | – | – | – | 7/69/83 |

**Fregatte, Normal**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 35/63/88 | 53/59/91 | 40/62/81 | 34/62/85 | – |
| lauschposten | 0/80/89 | 0/47/58 | 0/57/69 | 0/51/70 | – |
| geleit | 43/74/89 | 25/66/83 | 44/69/80 | 33/73/85 | 13/76/85 |
| minenluecke | 34/65/85 | 37/58/86 | 37/67/71 | 21/62/77 | – |
| treffpunkt | – | – | – | – | 0/66/71 |
| abschuetteln | – | – | – | – | 5/64/78 |

**U-Boot, Normal**

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 25/78/78 | 48/74/85 | 44/83/80 | 35/85/84 | – |
| lauschposten | 0/94/89 | 0/58/70 | 0/76/78 | 0/74/90 | – |
| minenluecke | 14/60/69 | 24/72/65 | 33/80/72 | 20/79/61 | – |
| abfangen | 36/69/86 | 44/68/89 | 55/82/96 | 53/82/93 | – |
| treffpunkt | – | – | – | – | 22/67/85 |
| abschuetteln | – | – | – | – | 2/62/66 |

Abweichungen Schnellfahrt (offen, begründet): der **Rennfahrer** liegt meist über 20 % (Durchbruch 23–53 %, U-Boot
Abfangen bis 55 %): auf 7 × 11 ist der Weg kurz und es fehlen Gegner, die das freie Radar bestrafen; die Peilstation
bleibt deshalb immer erhalten. **Fjord**: Rennfahrer 46–53 % fast gleichauf mit dem Vorsichtigen (schmale gerade Rinne).
**U-Boot**: Vorsichtiger oft 74–94 % (Lauschposten Sund 94). **Minenlücke** Inselkette/Küste Kluger 61–77 unter 75.
Leicht und Schwer siehe Ergebnisdatei (Schwer liegt jetzt durchweg unter Normal, Leicht meist darüber; Fjord Leicht Vorsichtiger 46–52 darunter).

**Feste Haltungen** (Korvette, Sund, Durchbruch, 500 Seeds; Erfolg / versenkt / Zeit / Schatten in %):

| Haltung | Normal | Leicht |
|---|---|---|
| Äußerste + Still | 52 / 48 / 0 / 3 | 72 / 28 / 0 / 12 |
| Äußerste + Begrenzt | 38 / 61 / 0 / 1 | 62 / 38 / 0 / 7 |
| Marsch + Still | 62 / 38 / 0 / 9 | 79 / 21 / 0 / 24 |
| Marsch + Begrenzt | 50 / 50 / 0 / 4 | 69 / 31 / 0 / 9 |
| Schleich + Still | 0 / 57 / 43 / 0 | 0 / 38 / 62 / 0 |
| Schleich + Begrenzt | 0 / 81 / 19 / 0 | 0 / 62 / 38 / 0 |
| Rennfahrer | 13 / 87 / 0 / 0 | 30 / 70 / 0 / 3 |
| Vorsichtiger | 52 / 47 / 0 / 4 | 70 / 30 / 0 / 8 |
| Kluger | **80** / 19 / 1 / 12 | **94** / 5 / 1 / 30 |

Äußerste + Still ist in der Simulation **28 Punkte schlechter als der Kluge** und schlechter als Marsch + Still (der
Spieltest mit 4 von 6 Siegen war eine kleine Stichprobe mit menschlicher Wegwahl). Reine Schleichfahrt schafft die
Strecke nie (12 Züge für 15–19 Hex) – die Zuganzahl ist bewusst so knapp: Schleichfahrt lohnt abschnittsweise in
Sensorreichweite (der Kluge nutzt sie dort). Auf Leicht gab Marsch + Still vorher **42 %** Schatten bei 90 % Erfolg;
mit Schwelle −1 sind es 24 % bei 79 % (Rennfahrer Leicht 30–70 % ≤ 70).

**Laufbahn** (40 Laufbahnen je Spielweise à 100 Fahrten; Vorschlag „Nächste Fahrt“, jede fünfte Fahrt Tagesfahrt, mit
Ereignissen; Median der Fahrten bis zum Dienstgrad):

| Spielweise | Ø Erfahrung je Fahrt | Leutnant | Kapitänleutnant | Korvettenkapitän | Fregattenkapitän | Kapitän zur See | Flottillenadmiral |
|---|---|---|---|---|---|---|---|
| Vorsichtiger | 643 | 3 | 12 | 23 | 38 | 59 | 85 |
| Kluger | 787 | 2 | 9 | 17 | 29 | 45 | 67 |

Mit den Vorlageschwellen (1 500 / 4 000 / 8 000 / 14 000 / 22 000 / 35 000) lag Kapitänleutnant bei 3–4 Fahrten und
Kapitän zur See bei 25–32 – deshalb die neuen Schwellen 2 500 / 8 000 / 15 000 / 25 000 / 38 000 / 55 000 (Abschnitt 17):
ein durchschnittlich guter Spieler wird nach etwa **10 Fahrten Kapitänleutnant** und nach etwa **50 Kapitän zur See**.

### 11.6 Ergebnis der Simulation (Waffen, Abschnitt 21, 29.11.2026)

Aufruf: `node sim/waffen.ts --seeds 500 --diff normal` (Schwer, Leicht: 300 Seeds) und `node sim/simulate060.ts --seeds
1000 --diff alle --art ereignisse`, gleiche Seeds `sim-0 …`, mit Ereignissen. Ergebnisdatei: `sim/ergebnis-waffen.txt`.
Alle Spielweisen fahren wie der Kluge; nur Waffen und Ausrüstung unterscheiden sich:

- **K0** Kluger ohne Waffen (Stand 0.6), **K** Kluger mit Waffen nach Lage (Standardausrüstung; `sim/waffen-spielweisen.ts`:
  Leichttorpedo auf jedes georteten U-Boot in Reichweite, Seezielflugkörper nur bei Feuerleitung oder Alarm auf einen
  Schützen in dessen Waffenreichweite mit ≥ 55 % Treffer, Luftabwehr nur bei Alarm mit Reserve von 2 Fla-FK und nie auf
  offener See (Funkpeilung), Mine am Engpass des Nebenziels oder an einer Engstelle mit Verfolger),
- **KW** wie K mit Waffenausrüstung (Schiffe: Beschichtung, Entkopplung, Seezielflugkörper, Täuschkörper; U-Boot:
  Beschichtung, Zusatzbatterie, Geräuschtäuschkörper, Minen),
- **D** Draufgänger: Seezielflugkörper, Fla-FK+, Leichttorpedos, Schleppsonar, Täuschkörper; schießt auf **alles** in
  Reichweite (U-Boot: Minen wo immer möglich, Torpedo auf jedes Ziel),
- **RW** Rennfahrer, der mit seiner Ausrüstung auf alles schießt.

**Mittel über alle Schauplätze und Missionen** (Erfolg % · versenkt % · Ø Punkte · Waffeneinsätze je Fahrt (mit Bordgeschütz/Torpedo) · Gegner ausgeschaltet je Fahrt):

| Schiff, Stufe | K0 | K | KW | D | RW |
|---|---|---|---|---|---|
| Korvette Normal | 81 · 13 · 774 | 81 · 13 · 775 · 0,68 · 0,05 | 80 · 13 · 768 · 0,69 · 0,07 | **70** · 23 · 659 · 1,13 · 0,82 | 13 · 75 · 150 |
| Fregatte Normal | 78 · 14 · 796 | 78 · 14 · 799 · 0,72 · 0,06 | 78 · 14 · 796 · 0,75 · 0,10 | **67** · 22 · 684 · 1,21 · 0,87 | 17 · 70 · 192 |
| U-Boot Normal | 76 · 18 · 754 | 76 · 18 · 754 | 75 · 19 · 788 · 1,10 · 0,10 | **58** · 34 · 608 · 3,60 · 0,07 | 12 · 83 · 137 |
| Korvette / Fregatte / U-Boot Schwer (Erfolg) | 52 / 52 / 55 | 53 / 53 / 55 | 51 / 52 / 55 | **41 / 40 / 40** | 8 / 11 / 7 |
| Korvette / Fregatte / U-Boot Leicht (Erfolg) | 92 / 91 / 90 | 92 / 91 / 90 | 92 / 91 / 88 | **88 / 88 / 77** | 29 / 33 / 37 |

**Korvette, Normal** (Erfolg in %: K0/K/KW/D/RW)

| Mission | Sund | Fjord | Inselkette | Küste | Offene See |
|---|---|---|---|---|---|
| durchbruch | 80/80/80/67/14 | 90/90/90/88/19 | 82/83/83/79/26 | 84/84/84/71/16 | – |
| lauschposten | 77/75/76/58/0 | 86/85/86/74/0 | 80/79/80/60/0 | 84/84/84/72/0 | – |
| geleit | 83/85/85/72/19 | 85/86/87/76/8 | 74/76/77/68/23 | 76/77/77/70/18 | 70/70/70/70/15 |
| minenluecke | 84/84/83/73/18 | 90/90/91/85/13 | 80/81/73/68/23 | 86/86/85/73/14 | – |
| sperrlinie | – | – | – | – | 79/79/71/50/38 |
| treffpunkt | – | – | – | – | 74/74/73/60/1 |
| abschuetteln | – | – | – | – | 75/75/75/62/6 |

Fregatte und U-Boot je Feld in der Ergebnisdatei.

**Befund:**
- **„Alles abschießen“ ist keine Dominanzstrategie.** Der Draufgänger liegt in jeder Stufe deutlich unter dem Klugen
  (Normal −11 / −11 / −18 Punkte, Schwer −12 bis −15, Leicht −3 bis −13), wird fast doppelt so oft versenkt und holt
  rund 115 Punkte weniger – obwohl er je Fahrt 0,8–0,9 Gegner ausschaltet. Nur im Geleit über die offene See liegt er gleichauf (Fregatte 76 zu 75 %, innerhalb der Streuung von 500 Seeds).
- **Mit Verstand eingesetzt sind Waffen ein Werkzeug, keine Abkürzung:** K und KW liegen ±1 Punkt bei K0 (Ø Punkte
  gleich oder knapp darüber). Minen bringen dem U-Boot über das Nebenziel „Engpass sperren“ Punkte (+34 je Fahrt), aber
  keinen Erfolg; die Waffenausrüstung kostet Stealth-Punkte (KW in der Minenlücke ohne Entmagnetisierung −5 bis −8).
- **Zielquoten aus Abschnitt 11 halten:** Rennfahrer und Vorsichtiger unverändert (bitgleich, sie schießen nicht); der
  Kluge mit Waffen (simulate060) weicht höchstens ±4 Punkte von 11.5 ab (Korvette Normal 80–91 auf Küstengewässern,
  Offene See 74–75). Ohne Waffenbefehl ist jeder Zug bitgleich zu 0.6 (geprüft: Normal, 300 Seeds, alle Felder).
- **Erste Fassung des Klugen** (Luftabwehr auch auf offener See, Seezielflugkörper auch auf den Zerstörer) verlor in der
  Sperrlinie 4–5 Punkte (freie Abstrahlung → Funkpeilung, 45 % gegen den Zerstörer). Das ist die gewünschte Lehre und
  wurde in der Spielweise korrigiert, nicht in den Regeln – die Startwerte aus Abschnitt 21 bleiben **Endwerte**.
- **Offen** (gelöst in 11.7): Der Rennfahrer, der schießt (RW), gewann mit der Luftabwehr auf offener See (Sperrlinie
  38–51 % statt 29–37 %) – er strahlt ohnehin frei, der Verrat kostete ihn wenig.

### 11.7 Ergebnis der Simulation (Luftabwehr unter Funkpeilung, Werft im Feldzug, 29.11.2026)

Aufruf: `node sim/waffen.ts --seeds 500 --diff normal|schwer|leicht` (alle drei Stufen mit **500 Seeds je Feld**, mit
Ereignissen) und `node sim/feldzug.ts --n 1000 [--ereignisse]`. Ergebnisdateien: `sim/ergebnis-waffen.txt`,
`sim/ergebnis-feldzug.txt`.

**Ursache (Diagnose, Sperrlinie Normal, 500 Seeds):** Der ganze Vorteil des RW kam aus der Luftabwehr (ohne sie 28 / 40 %,
mit ihr 38 / 51 %, 1,4–1,6 abgeschossene Aufklärer je Fahrt), und zwar aus dem **Bruch der Meldung**: der Rennfahrer
steht fast immer auf Melden, der Abschuss warf die Küste auf Verfolgen zurück. Schnellerer Ersatz allein half kaum;
ohne Meldungsbruch fiel er sofort auf die Höhe des Rennfahrers ohne Waffen.

**Änderung (Abschnitt 21):** Hört eine Funkpeilstelle das Feuerleitradar (offene See: immer), bricht ein Treffer die
Meldung nicht, die Kette steigt auch nach Treffer um 2 (bis Melden), der Ersatz kommt nach 2 statt 3 Zügen. Der Kluge
schießt unter Funkpeilung nie mit der Luftabwehr, der Vorsichtige und der Rennfahrer schießen gar nicht: **K0, K und KW
sind bitgleich zu 11.6** (Normal, alle Felder), die Zielquoten aus 11.5 bleiben unverändert.

**Sperrlinie, Erfolg in % (K0 / K / KW / D / RW), vorher → nachher** (vorher Schwer und Leicht mit 300 Seeds, daher
weichen dort auch K0/K um 1–2 Punkte ab):

| Schiff | Normal | Schwer | Leicht |
|---|---|---|---|
| Korvette | 79/79/71/50/**38** → 79/79/71/46/**28** | 61/61/50/39/**38** → 62/62/51/34/**26** | 88/88/84/77/**70** → 88/88/84/72/**63** |
| Fregatte | 81/81/78/63/**51** → 81/81/78/55/**33** | 70/70/59/52/**53** → 69/69/60/45/**33** | 89/89/89/83/**76** → 90/90/87/79/**66** |
| U-Boot | 86/86/86/65/28 (unverändert, keine Luftabwehr) | 79/79/79/60/27 | 88/88/87/81/42 |

Zum Vergleich der Rennfahrer ohne Waffen (11.5): Normal 29 / 37, Schwer 31 / 38, Leicht 64 / 70. Der schießende
Rennfahrer liegt jetzt **gleichauf oder darunter** – Schießen lohnt sich für ihn nicht mehr. Auch Geleit auf offener See
sinkt für RW (Korvette 15 → 12, Fregatte 29 → 21), der Draufgänger verliert in der Sperrlinie 4–8 Punkte.

**Mittel über alle Felder** (Erfolg % · versenkt % · Ø Punkte):

| Schiff, Stufe | K0 | K | KW | D | RW |
|---|---|---|---|---|---|
| Korvette Normal | 81 · 13 · 774 | 81 · 13 · 775 | 80 · 13 · 768 | 69 · 23 · 654 | 13 · 76 · 142 |
| Fregatte Normal | 78 · 14 · 796 | 78 · 14 · 799 | 78 · 14 · 796 | 66 · 23 · 675 | 16 · 72 · 179 |
| U-Boot Normal | 76 · 18 · 754 | 76 · 18 · 754 | 75 · 19 · 788 | 58 · 34 · 608 | 12 · 83 · 137 |
| Korvette / Fregatte / U-Boot Schwer (Erfolg) | 52 / 52 / 55 | 52 / 53 / 55 | 51 / 52 / 54 | 40 / 39 / 40 | 7 / 10 / 8 |
| Korvette / Fregatte / U-Boot Leicht (Erfolg) | 92 / 91 / 90 | 92 / 91 / 90 | 92 / 91 / 89 | 88 / 87 / 77 | 28 / 32 / 37 |

**Feldzug mit nachladbaren Waffen (15.5)** – 1000 Feldzüge je Spielweise, Werft repariert, lädt dann die Waffen bis voll
und gibt den Rest für Täuschkörper/Fla-FK bzw. Geräuschtäuschkörper/Torpedos aus. Anteil, der den Feldzug übersteht
(ohne → mit Ereignissen); „alt“ = Waffen nicht nachladbar:

| Schiff | Rennfahrer | Vorsichtiger | Kluger | KW (Waffenausrüstung) | D (Draufgänger) alt → neu | nachgeladen je Feldzug (KW / D) |
|---|---|---|---|---|---|---|
| Korvette | 0 / 0 % | 14 / 13 % | **45 / 44 %** | 43 / 42 % | 28 → 29 / 25 → 27 % | 0,07 / 2,0 |
| Fregatte | 1 / 1 % | 13 / 13 % | **45 / 45 %** | 46 / 45 % | 28 → 28 / 27 → 27 % | 0,10 / 2,0 |
| U-Boot | 0 / 0 % | **19 / 20 %** | **38 / 37 %** | 39 / 37 % | 30 → 30 / 28 → 27 % | 1,0 / 4,9 |

- Rennfahrer, Vorsichtiger und Kluger mit Standardausrüstung laden nichts nach (der Kluge der Fregatte hat ohne
  Schleppsonar kein Ziel für Leichttorpedos) und sind **bitgleich** zur Werft ohne Waffen. Kluger 37–45 % im Ziel (30–45).
- Mit Waffenausrüstung lädt der Kluge selten nach (Seezielflugkörper 0,1 je Feldzug, Minen 1 je Feldzug), der
  Draufgänger 2–5 Stück; das hebt ihn um höchstens 2 Punkte und lässt ihn weit unter dem Klugen. Die Preise (1 / 1 /
  ½ Werftpunkt je Stück) machen „alles abschießen“ im Feldzug nicht stärker.
- **Abweichung (offen, nicht durch diese Änderung):** Vorsichtiger der Schiffe 13–14 % knapp unter 15 (11.4: 16–17 %);
  die Verschiebung stammt aus den Änderungen von 0.6/0.7 an den einzelnen Fahrten, die Werft ändert daran nichts.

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
mit „Sim:“ (Herleitung in 11.3 und 11.4). Der Spielstand bleibt reines JSON; alle neuen Felder sind optional. Eine Fahrt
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
  Land); **alle bis auf eines** sind vermint. Die Lücke ist von Süd nach Nord **direkt befahrbar** (Wasser vor und hinter
  ihr; Sim 11.4: sonst führte der einzige Weg über ein vermintes Nachbarfeld). Der Lagebrief nennt die Lücke mit 60 %
  richtig, sonst ein Nachbarfeld (Marke „Lücke?“). Hilfen: Entmagnetisierung, Schleichfahrt und **Minenmeidesonar** (2 Punkte, Schiffe): bei Schleich- oder
  Marschfahrt Minen in Nachbarfeldern als Marke „Minen!“.
- **Geleitzug abfangen**: Geleitzug (2 Hex je Zug, Akustik 5) quert von West nach Ost oder umgekehrt (im Fjord die Rinne
  hinab; in der Inselkette zwischen dem ersten und zweiten Riegel – Sim 11.4); der Lagebrief nennt Feld und Zug, an dem er
  erwartet wird. Begleitschutz: die U-Jagd-Fregatte der Schwierigkeit.
- **Abschütteln**: Der Fühlungshalter muss nach **3 Zügen abdrehen** (Treibstoff), die Ablösung erscheint 3 Züge später am
  Rand (Sim; Entwurf: Kette 2 Züge auf 0 halten – unspielbar schwer).
- **Schwellenaufschlag je Mission** (Sim, + = schwerer zu finden): Lauschposten +1, Geleit +2, Minenlücke +1, Abfangen
  +2, Treffpunkt +1, Abschütteln +3, sonst 0. **Einzelaufschläge** (Sim 11.4, `thresholdMod.special`): Schiffe
  Inselkette/Lauschposten +1; U-Boot Offene See/Abschütteln +1, Sund/Abfangen −1, Fjord/Abfangen −1, Offene See/Treffpunkt −1.

### 15.3 Schauplätze und Kartengröße

Alle erfunden, Start am Südrand, Ziel Reihe 0, aus dem Seed erzeugt. Die Größe steht in `map.cols`/`map.rows`.

| Schauplatz | Bild | Größe | kürzester Weg | Schwelle |
|---|---|---|---|---|
| **Sund** (Kalvarsund) | wie bisher, zwei Landzungen | 9 × 13 | 15–19 | 0 |
| **Fjord** (Skarvfjord) | mäandernde, 2–3 Hex breite tiefe Rinne zwischen Felswänden, Seitenarme, flache Schwelle an der Mündung | 11 × 15 | 16–22 | 0 |
| **Inselkette** (Holmskär) | drei Inselriegel quer, Durchlässe (Engstellen), Flachwasser um die Inseln | 11 × 15 | 14–19 | −1 (Sim) |
| **Küste** (Brennvik) | Küste an einer Seite, offene See an der anderen, im Norden Mole mit 2 Hex breiter Einfahrt | 11 × 15 | 14–19 | 0 |
| **Offene See** (Grauwasser) | kaum Land (Sperrlinie: zwei lange Inseln mit 3 Hex breiter Enge) | 13 × 17 | 16–22 | 0 |

- **Peilstation** im Fjord und an der Küste am Ufer mit dem freiesten Blick über das Fahrwasser (gewichtet nach
  Sichtfeldern in 9 Hex), sonst wie Stufe 2 irgendwo an Land. **Fjord** (Schiffe, ab Normal): statt eines der Küstenradare
  eine zweite Peilstation (Sim 11.4: die Felswände nahmen dem Radar die Sicht, das Tempo zahlte sich aus).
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

- **4–6 Fahrten** (Sim 11.4: vorher 5–8; aus dem Seed oder gewählt), Schauplatz reihum ab einem Startwert, Mission je
  Fahrt aus den erlaubten, möglichst ohne Wiederholung; Schwierigkeit: erstes Drittel leicht, die letzte(n) Fahrt(en) schwer (ein Viertel, mind.
  eine), dazwischen normal.
- **Bleibt erhalten**: Rumpf, Fla-FK, Täuschkörper (U-Boot: Torpedos, Geräuschtäuschkörper), Ausrüstung, der Vorrat der
  Waffen aus Abschnitt 21 (Seezielflugkörper, Leichttorpedos, Minen). Feuer wird gelöscht, die Batterie geladen.
- **Werftpunkte** nach jeder Fahrt: 3 + 4 bei Erfolg + 1 (Lotse) bzw. 2 (Schatten). Kosten: 1 Rumpfpunkt = 1, 2 Fla-FK = 1,
  1 Täuschkörpersalve = 1, 2 Torpedos = 1, 1 Geräuschtäuschkörper = 1, Ausrüstung = ihre Punkte (an Bord höchstens 10;
  Ausbau ohne Erstattung). Übrige Punkte bleiben.
- **Waffen nachladen** (0.7, Abschnitt 21; Sim 11.7): 1 Seezielflugkörper = 1, 1 Leichttorpedo = 1, 2 Minen = 1 (je
  angefangene zwei), jeweils höchstens bis zum **vollen Vorrat** der Ausrüstung (Seezielflugkörper 2, Leichttorpedos
  Fregatte 2 + Ausrüstung 2, Minen 3). Nachladen ist nie teurer als Aus- und Wiedereinbau (3 / 2 / 2 Punkte). Einbau
  bringt den Vorrat der Ausrüstung mit, Ausbau kappt ihn auf den neuen vollen Vorrat. Die Werft zeigt je Waffe den
  Vorrat jetzt/voll, und die Vorschau „Nächste Fahrt“ nennt die Waffen, die sich für die Mission lohnen
  (Seezielflugkörper gegen Schnellboote und Zerstörer, Leichttorpedos in der Sperrlinie, Minen des U-Boots an Engstellen).
  Schnittstelle: `YardOrder.seeziel/ujagd/minen` (Stück), `yardStock`, `yardStockAfter`, `reloadCost`.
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
| Leicht | Satellit, Aufklärer, Funkpeilung, Handel (+ in jeder zweiten Lage Zerstörer – Sim) | Satellit, Aufklärer, Zerstörer, Funkpeilung (+ Handel oder U-Boot) |
| Normal | dazu Zerstörer (+ U-Boot, Aufklärer oder Handel) | dazu U-Boot (+ Aufklärer, Handel oder Horchkette) |
| Schwer | 2 Satelliten, Zerstörer, U-Boot (+ Aufklärer, Zerstörer oder U-Boot) | 2 Aufklärer, 2 U-Boote (+ Zerstörer oder Horchkette) |

  Sperrlinie fügt Horchkette und ein (Normal/Schwer zwei) U-Boot(e) hinzu, gegen das U-Boot ab Normal dazu einen zweiten
  Zerstörer samt Hubschrauber (Sim 11.4). Funkpeilung gegen das U-Boot (Sim 11.4) hört nur freie Abstrahlung, also nur
  das aufgetauchte Boot mit eigenem Radar.

### 15.9 Spielersicht für die Oberfläche

- `Message.event` (optional): dasselbe wie der Meldungstext strukturiert – `art` (peilung, verfolgung, feuerleitung,
  funkspruch, anflug, torpedo, mine, wetter, sichtung, sonar, aktivsonar, eigener_schuss, auftrag, kette), `zug`, und
  wo bekannt `quelle`, `peilung` (wie gemeldet, mit Peilfehler), `hex`, `entfernung`, `kette`, `ok`. Nur Spielerwissen.
- `AttackRecord.detail` (optional): Anzahl, Warnzeit, je Flugkörper Fla/Täuschkörper/Nahbereich/Treffer (null = Stufe
  nicht eingesetzt), Torpedo-Abwehrchance, Fehlziel, Treffer, Schaden, Ziel.
- Meldungstexte der Stufe 2 bleiben unverändert.
- 0.6.0: neue `art`-Werte **befehl** (Einsatzbefehl Zug 0, neuer Befehl), **ereignis** (Verstärkung-Warnpeilung, Notruf,
  technischer Ausfall, Reparatur, Wetterwarnung), **nebenziel** (angekündigt; erfüllt `ok: true`, verfehlt `ok: false`;
  auch die Notruf-Bergung), **tastet** (ESM hört einen Sender, der dich in diesem Zug **nicht** erfasst hat – Hinweis,
  kein Kontakt; vorher „peilung“). Neue Felder `ereignis` (EreignisArt) und `ereignisId`. **Kettensprung**: springt eine
  Kette in einem Zug um 2 oder mehr, kommt eine Meldung `art` **kettensprung** mit `kette` (neuer Stand, kein Deckel wie bei
„kette“) und `quelle` (die
  Sensoren), Text z. B. „KETTE: Die Küste springt von unbekannt auf Melden – Meldung von Peilstation, den du nicht
  hören konntest.“ Alle Meldungen des versenkenden Zugs tragen ein `event` (auch Folgezeilen eines Anflugs und „Das
  Schiff sinkt“).

### 15.10 Schnittstelle 0.6.0 (für die Oberfläche)

Alles ist rückwärtskompatibel: neue Felder optional, alte Spielstände und Ergebnisse bleiben gültig; ohne die neuen
Optionen entsteht jede Fahrt wie bisher (Ausnahme: die Regeländerungen aus dem Spieltest, Abschnitt 20).

**newGame(opts, R)** – neue Optionen in `NewGameOptions`:
- `ereignisse?: boolean` – Ereignisse planen und Einsatzbefehl als erste Meldung (Zug 0, `art` „befehl“). Standard
  **aus** (alte Fahrten bleiben nachspielbar). Empfehlung: an für freie Fahrt, Schnellfahrt und Feldzug, aus für die
  Einführung. Die Tagesfahrt (`newDailyGame`) bleibt unverändert ohne Ereignisse.
- `mode?: "schnell"` – Schnellfahrt (Abschnitt 18).
- `intro?: boolean` – Einführung (keine Auszeichnungen, nicht in Statistik/Bestwerten, zählt aber für die Laufbahn).
- Feldzug: `newCampaign({ …, ereignisse?: boolean })`, `CampaignState.ereignisse?`; `campaignGame` setzt
  `GameState.feldzug` (Seed des Feldzugs).

**GameState** (neu, optional): `mode?: "schnell"`, `ereignisse?: Ereignis[]` (enthält **auch noch nicht angekündigte**
Ereignisse = wahre Lage; anzeigen nur über `knownEvents(s)`), `feldzug?: string`, `intro?: boolean`.
`ShipState.ausfall?: { art: "radar" | "fahrt"; rest: number }` (aktiver Ausfall; `rest` = noch betroffene Züge
einschließlich des nächsten). `Objective.exitCols?: [number, number]` (neuer Befehl: Ausfahrt nur zwischen diesen
Spalten). `Mark.verdacht?: boolean` („Minen?“). `Orders.repair?: boolean` (Reparatur, 2 KP).

**Ereignis**: `{ id, art, zug, wirksam, bekannt, stand, titel, ziel?, spalten?, nebenziel?, threatId?, einheit?, bis?,
bonus?, ausfall?, wetter? }`; `art` ∈ neuer_befehl, nebenziel, verstaerkung, notruf, ausfall, wetter; `stand` ∈ geplant,
laeuft, erfuellt, verfehlt, entfallen, vorbei; `zug` = Ankündigung am Ende dieses Zugs (0 = mit dem Einsatzbefehl);
`ziel` = Hex für eine Marke auf der Karte (neues Zielfeld, Nebenziel-Marke, Notruf-Ort, Ankunft der Verstärkung).

**Funktionen**:

| Funktion | Ergebnis |
|---|---|
| `orderText(s, R)` | `{ zeitgruppe, namen: { schiff, rufname, stab, ort, ziel, deckname }, lage, auftrag, durchfuehrung, besonderes: string[] }` – jederzeit aufrufbar |
| `orderNames(s, R)` | nur Namen und Zeitgruppe |
| `orderMessage(s, R)` | Einsatzbefehl als Meldung (Zug 0) |
| `knownEvents(s)` | angekündigte Ereignisse (Spielerwissen) |
| `sideGoalResults(s, R)` | `{ id, art: "nebenziel"\|"notruf", titel, zug, ok, offen, bonus }[]` – maßgeblich, auch nach der Fahrt |
| `eventBonus(s, R)` | Bonuspunkte (0, wenn versenkt) |
| `fitOrders(s, o)` | Befehle an einen Ausfall anpassen (Äußerste → Marsch, frei → begrenzt) |
| `lessonsFor(s, R)` | `{ lehren: Lehre[] (≤ 3), lob: Lehre }`, `Lehre = { art, zug, text, hilfe, wirkung, hex? }` |
| `careerFrom(results, R)` | `Career = { xp, rank: RankInfo, missing, rides, passed: { missions, theaters, ships }, log: XpEntry[] }` |
| `rankOf(xp, R)` | `RankInfo = { index, key, name, xp, next: { name, xp } \| null }` |
| `unlocked(career, { allesFreischalten? }, R)` | `{ ships, theaters, missions, difficulties, modes, ubootTheaters, badge }` |
| `unlockedAt(rankIndex, R)` | dasselbe für einen Dienstgrad |
| `isUnlocked(career, { shipClass, theater, mission, difficulty, mode? }, { allesFreischalten? }, R)` | boolean; `mode` ∈ normal, schnell, feldzug, tagesfahrt (immer true) |
| `resultMode(r)` | Spielart eines Ergebnisses (tagesfahrt / feldzug / schnell / normal) |
| `nextRideSuggestion(career, results, R, { allesFreischalten? })` | `{ shipClass, theater, mission, difficulty, mode, art: knapp\|neu\|offen\|steigern\|tagesfahrt, grund }`; bei `art` „tagesfahrt“ die Tagesfahrt über `dailyConfig` starten |
| `missionAllowed(cls, theater, mission, R, mode?)` | prüft mit `mode` „schnell“ auch die Schnellfahrt |
| `isQuick(s)`, `quickSize(R)`, `quickTurns(n, R)`, `quickAllowed(…)`, `trimUnits(…)` | Schnellfahrt-Bausteine |
| `sunkBy(s)` | `SunkBy = { quelle, art, zug, kette, threatId }` oder null |
| `planEvents(s, R)`, `reinforcementSpawns(s, R)`, `chainJump(…)`, `suspectMines(…)` | Bausteine (Kern, Tests) |

**Debrief** (neu, optional): `versenktDurch?: SunkBy`, `sideGoals?: SideGoalResult[]`, `events?: Ereignis[]` (alle,
auch unangekündigte). Wertungszeilen „Nebenziel: …“ (+150) und „Seemannschaft: …“ (+200) in `score`/`total`. Rang
neu „Zu spät“. `sigShares` zählt Minentreffer mit (Signatur, die die Mine zündete).

**FahrtErgebnis** (neu, optional): `mode?`, `feldzug?`, `intro?`, `versenktDurch?`, `ereignisse?: boolean`,
`events?: EreignisArt[]`, `sideGoals?: { art, titel, ok, bonus }[]`, `bonus?` (in `score` enthalten). Zum Nachspielen
einer Fahrt `mode` und `ereignisse` an `newGame` weitergeben.

**EnemyView** (neu, optional): `reinforcements?: { turn, unit }[]` – eigene Verstärkung, die noch kommt; ab ihrem Zug
steht sie als Einheit in `units`.

**Auszeichnungen**: `awardsFor(r)` gestuft (`AWARD_GROUPS`: Schatten vor Ohne einen Schuss vor Unversehrt), höchstens
`MAX_AWARDS` = 3 je Fahrt (Missions-Auszeichnungen zuerst), Einführung keine; `bestValues`/`statistics` überspringen die
Einführung.

## 16. Einsatzbefehl und Ereignisse (0.6.0)

### 16.1 Einsatzbefehl

`orderText(state)`: kurzer Befehl im Funkspruch-Stil mit **Zeitgruppe** (`TTHHMMZ MON`, Tagesfahrt mit ihrem Datum),
erfundenen **Namen** aus dem Startwert (Schiffsname, U-Boot-Nummer, Rufzeichen, Stab, Zielort, Deckname der Operation;
Seegebiet = Ortsname des Schauplatzes). **Lage**: vermutete Gegner aus dem Lagebrief (Marken und Textzeilen, **mit**
dessen Fehlern), Wetter beim Auslaufen laut Vorhersage. **Auftrag**: Auftragstext der Mission (spiegelt einen neuen
Befehl wider). **Durchführung**: ein Hinweis aus Schiff, Mission und Lagebrief. **Besonderes**: Nebenziel, wenn es mit
dem Befehl kommt, und vage Andeutungen geplanter Ereignisse („Mit Verstärkung des Gegners ist zu rechnen.“). Nie die
wahre Lage. Texte ohne Feldkoordinaten: Ziele sind Marken auf der Karte, im Text mit Peilung und Entfernung in Hex.

### 16.2 Ereignisse

Je Fahrt aus einem eigenen Unterseed (`seed|ereignisse|Schiff|Schauplatz|Mission|Schwierigkeit|Art`), damit Karte,
Gegner und Würfelverlauf gleich bleiben: **0 / 1 / 2 Ereignisse mit 30 / 45 / 25 %**, Leicht und Schnellfahrt 0 / 1 mit
40 / 60 %. Art gewichtet ohne Wiederholung (neuer Befehl 1, Nebenziel 1,2, Verstärkung 1, Notruf 0,8, Ausfall 1, Wetter
1), wirksam ab Zug 3 bis Zuganzahl − 3, zwei Ereignisse mindestens 2 Züge auseinander. Angekündigt am Ende des Zugs
vor der Wirkung als Funkspruch (`Message.event`, siehe 15.9).

| Ereignis | Wirkung (Endwerte) | Gültigkeitsprüfung beim Erzeugen |
|---|---|---|
| **Neuer Befehl** | Lauschposten/Treffpunkt: Zielfeld ≤ 2 Hex verlegt (Marke „ziel“ wandert); Durchbruch, Minenlücke, Sperrlinie: Ausfahrt nur im Abschnitt ±1 Spalte (`exitCols`); jeweils **+1 Zug** (Treffpunkt: Zug X +1) | Weg höchstens 2 Hex länger, Zielfeld erreichbar und nicht Flachwasser; Minenlücke über die Lücke gerechnet; passt er beim Eintreffen nicht mehr (Lauschposten schon am Ziel, Treffpunkt zu spät), entfällt er still |
| **Nebenziel** (freiwillig, **+150**) | „markierte Stelle selbst aufklären“ (eigene Sichtung der Einheit), „Fischer an der Marke unbemerkt passieren“ (≤ 2 Hex, nie von ihm erfasst; nur Schiffe), „3 Züge Funkstille in Folge“ (Fenster 6 Züge; U-Boot: getaucht zählt) | nur Einheiten mit Lagebrief-Marke ≤ 2 Hex; 50 % mit dem Einsatzbefehl (ab Zug 1) |
| **Verstärkung** | Schnellboot (U-Boot: U-Jagd-Fregatte; offene See: Zerstörer) erscheint ab Zug X am Nordrand, möglichst weit vom Schiff (≥ 4 Hex); **2 Züge vorher** Warnpeilung (Meldung mit Peilung, Peilstrahl „Verband“) | Ankunftsfelder (Reihe 0–1, kein Flachwasser, ≥ 6 Hex vom Start) |
| **Notruf** (freiwillig, **+200** „Seemannschaft“) | Handelsschiff in Not 2–3 Hex neben dem erwarteten Weg; Bergung = Zug ≤ 1 Hex am Ort beenden mit höchstens 1 Hex Fahrt, bis 4 Züge nach der Ankündigung; im Bergungszug **Sicht +2** | Ort erreichbar, kein Flachwasser |
| **Technischer Ausfall** | Radar 2 Züge aus (Abstrahlung höchstens begrenzt, kein eigenes Radarbild) **oder** Höchstfahrt Marsch 2 Züge; **Reparatur 2 KP** (`Orders.repair`, wirkt ab dem nächsten Zug) | – |
| **Wetterumschwung** | Wetter ab Zug X (Seegang, Dunst, Überreichweite oder klar, anders als geplant), **2 Züge vorher** angekündigt | – |

Bonus zählt zu Punkten und Erfahrung, **nicht** zum Erfolg und nicht, wenn das Schiff sinkt. `sideGoalResults` ist
maßgeblich (der `stand` im Ereignis wird während der Fahrt nachgeführt; endet die Fahrt im selben Zug, steht dort noch
„laeuft“).

## 17. Laufbahn (0.6.0)

Reine Funktionen über der Liste der Fahrtergebnisse (älteste zuerst); bestehende Spieler bekommen die Erfahrung aus den
gespeicherten Ergebnissen nachberechnet. **Erfahrung** = Punkte der Fahrt (mindestens 0) + **200** je erstmals
bestandener Mission, Schauplatz und Schiff + **100** je Tagesfahrt. **Schnellfahrt**: halbe Punkte, keine
Erstbestanden-Boni (Abweichung von der Vorlage: sonst brächte die kurze Fahrt doppelt so schnell Erfahrung).
Mit „Alles freischalten“ gespielte, noch gesperrte Inhalte bringen **keine** Erfahrung (Prüfung mit dem Dienstgrad
vor der Fahrt). Tagesfahrt ist immer offen und zählt voll. Die **Einführung zählt als erste Fahrt** (als Ergebnis mit
`intro: true` in die Liste). Feldzug-Etappen zählen, sobald der Feldzug freigeschaltet ist und das Schiff fährt.

| Dienstgrad | Erfahrung (Vorlage) | Schaltet frei |
|---|---|---|
| Fähnrich zur See | 0 | Korvette, Sund, Durchbruch, Leicht/Normal, Schnellfahrt, Tagesfahrt |
| Leutnant zur See | **2 500** (1 500) | Lauschposten, Fjord, Schwer |
| Kapitänleutnant | **8 000** (4 000) | Fregatte, Minenlücke, Küste |
| Korvettenkapitän | **15 000** (8 000) | Geleit, Inselkette, Feldzug |
| Fregattenkapitän | **25 000** (14 000) | U-Boot (zunächst Sund und Fjord), Geleitzug abfangen |
| Kapitän zur See | **38 000** (22 000) | Offene See mit Sperrlinie, Treffpunkt, Abschütteln; U-Boot überall |
| Flottillenadmiral | **55 000** (35 000) | Auszeichnung und eigenes Abzeichen (`badge`) |

Schwellen aus der Laufbahn-Simulation (11.5): mit den Vorlagewerten erreichte ein durchschnittlich guter Spieler
Kapitänleutnant schon nach 3–4 Fahrten und Kapitän zur See nach 25–32.

**Nächste Fahrt** (`nextRideSuggestion`): 1. letzte normale Fahrt knapp gescheitert (Zeit, Versorger verloren oder
in den letzten 3 Zügen gesunken) und seither nicht bestanden → „Knapp gescheitert …– noch einmal!“; 2. neu
freigeschaltet und noch nie gespielt (Schiff, Schauplatz, Mission) → „Neu freigeschaltet: …“; 3. noch nicht bestanden
(wenigste Versuche zuerst) → „Noch nicht bestanden: …“; 4. alles auf Normal bestanden → Schwer; sonst Tagesfahrt.
Schwierigkeit Leicht, bis drei Fahrten bestanden sind, danach Normal.

## 18. Schnellfahrt (0.6.0)

`newGame({ …, mode: "schnell" })`: Karte **7 × 11** je Schauplatz (gleiche Bauart, kleiner Ausschnitt), Zuganzahl nach
der Regel aus 15.2, aber **8–10 Züge**; Lauschposten-Zielfeld 4–5 Hex vom Start; **3–4 Bedrohungen** (Zerstörer zählt mit
Hubschrauber doppelt): gestrichen wird zufällig, es bleiben Einheiten der Mission (Geleitzug, Sperrlinie: Horchkette
und ein U-Boot, Abschütteln: der Fühlungshalter), auf offener See der erste Zerstörer, außer bei der Sperrlinie die
erste Peilstation/Funkpeilung und mindestens ein Schütze. Anzahl je Schwierigkeit (Sim 11.5): Leicht 3 (1 Schütze),
Normal 3–4 (1), Schwer 4 (mindestens 2 Schützen). Alle Schiffe; **Sperrlinie nicht** (`R.schnell.excluded`, auf 7
Spalten zu kurz; `missionAllowed(…, "schnell")` liefert false). **Schwelle** (Sim 11.5): −2, dazu Lauschposten +1,
Geleit +1, Abschütteln +2, Abfangen −2, Fjord −1; Schiffe auf Leicht +1 (hebt das Leicht −1 aus Abschnitt 20 auf). Eigene Bestenliste
„Schnell“ über `FahrtErgebnis.mode`. Tagesfahrt unverändert.

## 19. Lehren aus der Fahrt (0.6.0)

`lessonsFor(state)`: höchstens **drei Lehren** und **ein Lob**, nach Wirkung geordnet (Kontakte + Kettenschritte bzw.
Treffer der Ursache), jede mit Zug (für „Zug ansehen“), Text, Hilfe und – wo sinnvoll – Ort (`hex`, wahre Lage, nur
in der Nachbesprechung). Nur aus Fahrtprotokoll und Regeln.

| Lehre (`art`) | erkannt, wenn | Wirkung |
|---|---|---|
| abstrahlung | Abstrahlung frei (oder Störsender) und ein Peilsensor hatte dich in diesen Zügen | Kontakte + Kettenschritte |
| fahrt | Äußerste Fahrt und Akustik-Kontakte | Kontakte + Kettenschritte |
| breitseite | Kontakt bei Breitseite (Radar/Sicht) zu einem Sensor mit bekanntem Ort (Lagebrief-Marke ≤ 2 Hex oder frühere eigene Sichtung) | Kontakte + Kettenschritte |
| haken | Kette ≥ 3 (Meldung), im nächsten Zug Angriff ohne Haken | 2 + 3 je Treffer |
| abwehr | Täuschkörper eingesetzt bei Radar ≥ 4 (mit Chance bei Radar 2 zum Vergleich) | Fehlschläge + 3 je Treffer |
| uboot | eigenes U-Boot erfasst beim Schnorcheln oder aufgetaucht (Hinweis auf Sprungschicht, wenn vorhanden) | Kontakte + Kettenschritte |
| lagebrief | im Lagebrief fehlende Einheit hatte dich oder griff an | Kontakte + 2 je Angriff + 3 je Treffer |
| zeit | Zeit abgelaufen: Schleichfahrt/Liegen (zu Beginn) und fehlende Hex | 8 + solche Züge |
| mine | Minentreffer (Fahrstufe, Entmagnetisierung) | 4 je Treffer |
| nacht | nachts gesehen, nicht abgedunkelt | Kontakte |
| warnzeit | Abstrahlung still, kurze Warnzeit, Treffer | 3 je Treffer |
| fischer | Fischer/Handelsschiff meldete dich | Kontakte |

Lob (`art`): schatten (erfüllt, nie über Kette 1), haken_gut, abwehr_gut, ruhig (mind. die Hälfte der Züge ohne Kette),
spuernase, eilig (≥ 3 Züge Rest), unversehrt, nebenziel; sonst „durchgehalten“.

## 20. Spieltest 0.6.0: Änderungen

- **Minen**: Schaden 4 → **3** für Schiffe (U-Boot bleibt 4: mit 3 stieg Minenlücke Vorsichtiger auf 72–89 %); „Minen?“-Verdacht nach einem Treffer; Lagebrief-Fehler nie bei
  Minen (Abschnitt 7.1). Der Kluge der Simulation meidet Felder mit Minenmarke (auch Verdacht).
- **Leicht mit Schiffen: Schwelle −1** (`thresholdMod.special`, Sim 11.5): stures Geradeausfahren mit Marsch und Stille
  gab in 42 % „Schatten“ (Korvette, Sund) – jetzt 1–2 echte Gefahrenmomente. Damit ändert sich auch Sund/Durchbruch
  Leicht der Stufe 2.
- **Haltungen** (Sim 11.5, `sim/haltung.ts`): Äußerste mit Stille ist in der Simulation deutlich schlechter als der
  Kluge; reine Schleichfahrt schafft die Strecke nie (Zuganzahl ≈ Weg / 1,4 Hex) – sie lohnt nur abschnittsweise.
- **Tödlicher Treffer** vollständig im letzten Logeintrag, alle Meldungen mit `event`; `versenktDurch`.
- **Texte**: keine Feldkoordinaten, U-Boot-Lagebrief ohne Bordgeschütz, Einzahl/Mehrzahl, Rang „Zu spät“.
- **Auszeichnungen** gestuft, höchstens 3, Einführung ausgenommen; „Spürnase“ nur durch eigene Aufklärung (gehörtes
  Aktivsonar zählt nicht).
- **Eigenes Radar** bei Abstrahlung still: keine Radarsichtung mehr (vorher bei Entfernung 0, z. B. Flugzeug über dem
  Schiff, Bordhubschrauber).
- **Kette**: Sprung um ≥ 2 erklärt; ESM ohne Kontakt als „tastet“.

## 21. Waffen: Eingriffe mit Preis

Vier neue Spielzüge (vom Nutzer gewählt). Grundsatz: **Jede Waffe kann ein Kettenglied brechen, aber Feuern ist laut.**
Jeder Einsatz kostet Kommandopunkte und Vorrat, hebt im selben Zug Signaturen (Aufschlag wie beim Bordgeschütz) und
**verrät den Ort**: die Küste erhält eine Ortung am eigenen Feld, ihre Kette steigt um den angegebenen Wert – höchstens
bis **Melden (3)**, wenn ein Schütze bereit ist (dann mit Meldung am eigenen Ort), sonst bis **Verfolgen (2)**. Danach
läuft der Zug normal weiter (Entdeckungswürfe können die Kette noch im selben Zug auf Zuweisen treiben). Höchstens
**eine Waffe je Zug** (Bordgeschütz und eigener Torpedo zählen mit). Alle Zahlen sind Startwerte; die Simulation prüft
sie (Abschnitt 11.6: keine Änderung nötig, die Startwerte sind Endwerte; 11.7: Luftabwehr unter Funkpeilung
nachgeschärft; Zahlen in `rules-waffen.ts`).

| Waffe | Wer | Ziel (eigene Ortung, höchstens 1 Zug alt) | Kosten | Wirkung | Verrät dich |
|---|---|---|---|---|---|
| **Luftabwehr** | Korvette, Fregatte | Seefernaufklärer oder U-Jagd-Hubschrauber, ≤ 4 Hex; Abstrahlung muss in diesem Zug **frei** sein | 1 KP, **2 Fla-FK** (fehlen danach bei der Abwehr) | je Fla-FK 55 % (zusammen ≈ 80 %): Einheit aus dem Spiel; hatte sie dich im letzten Zug, ist die **Meldung gebrochen** (Kette höchstens Verfolgen) – **nicht unter Funkpeilung** (s. u.) | IR +1, Sicht +1 (Startflamme); Kette Küste +2, nach Treffer nur +1 (bis Verfolgen); unter Funkpeilung auch nach Treffer +2 (bis Melden) |
| **Seezielflugkörper** | Korvette, Fregatte mit Ausrüstung | Schnellboot, Zerstörer, U-Jagd-Fregatte, Geleitzug, ≤ 6 Hex | 2 KP, 1 Flugkörper (Ausrüstung: 2) | Treffer = Ziel aus dem Spiel; der Gegner wehrt ab: Schnellboot 25 %, Geleitzug 30 %, U-Jagd-Fregatte 45 %, Zerstörer 55 %. War das Ziel der **zugewiesene Schütze**, fällt die Kette auf Melden (Zuweisen gebrochen) | Abstrahlung +2, IR +2, Sicht +2; Kette Küste +2 |
| **U-Jagd** | Fregatte (2 Leichttorpedos, Bordhubschrauber/Werfer), Korvette nur mit Ausrüstung | geortetes U-Boot (Schleppsonar oder Bordhubschrauber), ≤ 3 Hex | 2 KP, 1 Leichttorpedo | 60 % (Ortung durch den Bordhubschrauber +15 %): U-Boot versenkt, seine Kette erlischt | Akustik +1, Sicht +1; Kette Küste +1 (bis Verfolgen) |
| **Minen legen** | U-Boot mit Ausrüstung | eigenes Feld, nur **Flachwasser oder Engstelle** | 1 KP, 1 Mine (Ausrüstung: 3) | befährt eine gegnerische Überwassereinheit (oder ein U-Boot) das Feld, trifft die Mine mit 60 % (je Einheit und Zug ein Wurf; gezündet ist sie verbraucht) | Akustik +1 beim Legen; bei jeder Detonation Kette Küste +1 mit Ortung **am Minenfeld** (Verdacht, kein aktueller Ort) |

**Ausrüstung** (Schiffe 10 Punkte, U-Boot 10 Punkte):

| Ausrüstung | Wirkung | Punkte |
|---|---|---|
| Seezielflugkörper | 2 Seezielflugkörper (Korvette, Fregatte) | 3 |
| Leichttorpedos (U-Jagd) | +2 Leichttorpedos; die Korvette kann erst damit U-Boote angreifen | 2 |
| Minen (U-Boot) | 3 Minen zum Legen | 2 |

**Funkpeilung hört die Luftabwehr** (Sim 11.7): Steht eine Funkpeilstelle der Küste in Reichweite (offene See: immer),
hört sie das Feuerleitradar der Luftabwehr. Die Küste weiß dann ohnehin, wo du bist: ein Treffer **bricht die Meldung
nicht**, die Kette steigt wie beim Fehlschuss (+2, bis Melden), und der **Ersatz-Aufklärer kommt nach 2 statt 3
Zügen**. Die Vorschau sagt es an („Funkpeilung hört dich: auch nach Treffer +2, Meldung bleibt“), nach dem Schuss eine
Meldung. (`rules-waffen.ts`: `fla.funk`, Prüfung `funkHoert`.)

**Gegner reagiert:** Ein abgeschossener **Aufklärer wird nach 3 Zügen ersetzt** (neuer Aufklärer am Kartenrand, der zur
letzten Ortung fliegt; Hubschrauber nur, solange sein Schiff schwimmt). Die Ortung aus dem Verrat führt Schnellboote und
Kriegsschiffe zum eigenen Ort (wie jede Ortung, 15.4). `EnemyView.losses` nennt verlorene Einheiten (Zug, Ort).

**Nebenziel „Engpass sperren“** (nur U-Boot mit Minen und Ereignissen): wer Minen an Bord nimmt und noch kein
Nebenziel hat, bekommt eine Ergänzung zum Einsatzbefehl – eine Engstelle bzw. ein flaches Feld nahe dem erwarteten Weg
ist markiert; erfüllt, wenn dort (≤ 1 Hex) eine Mine liegt (+150). Aus eigenem Unterseed, alte Fahrten bleiben gleich.

**Anzeige:** Vor dem Zug nennt die Oberfläche Kosten und Folgen („verrät dich: IR +2, Sicht +2, Abstrahlung +2 ·
Kette Küste +2“) und die Trefferchance. Nach dem Zug: Meldungen `event.art` **eigener_schuss** (mit `waffe`), **verrat**
(Kette vorher → nachher), **mine_gelegt**, **mine_detoniert**. Nachbesprechung und Gegnersicht zeigen jeden Einsatz mit
Folgen (`Debrief.waffen`), die Lehren nennen teure Schüsse („Dein Seezielflugkörper in Zug 6 brachte die Küste auf
Zuweisen“) und loben gebrochene Glieder.

## 22. Mehrspieler 0.8.0: U-Boot gegen U-Jäger, Gemeinsam gegen die KI

Umsetzung von VORLAGE-MEHRSPIELER 4 und 5 (dazu 6/6a/7/9). Mehrspieler-Regelversion `PARTIE.version` 2 (laufende
0.7-Partien werden nachgerechnet und laufen bei gleichem Verlauf weiter). Zahlen in `partie-regeln.ts`.

### 22.1 U-Boot gegen U-Jäger (`ujagd`)

- Gejagter fährt **nur das U-Boot** (alle U-Boot-Regeln aus 15.7 und 21: Tiefe, Batterie, Schnorcheln, Torpedos,
  Minen legen mit Ausrüstung). Missionen: **Durchbruch getaucht** (Mission Durchbruch) und **Lauschposten** in
  Küstengewässern; auf **Offener See** (Grauwasser) **Durch die Sperrlinie** – die vorhandenen Regeln erlauben dort keine
  andere Durchbruchsmission. Karte und Schwelle wie im Solo mit U-Boot.
- Katalog des Jägers (Punkte 10/14/18, höchstens 2 gleiche, 3 Hex Abstand zum Start): U-Jagd-Fregatte 5 (Wasser),
  U-Jagd-Hubschrauber 4 (Land, ab Zug 2 in der Luft), Seefernaufklärer 3 (Kartenrand, ab Zug 3; gegen das U-Boot mit
  Sonarbojen/MAD auf Verdacht und 2 Leichttorpedos), Horchkette 2, Minenfeld 2, Küstenradar 2 (wirkt nur gegen
  Aufgetaucht/Mast). Alle melden an die Küste.
- Befehle (3 BP) wie 3.2, dazu: **Fregatte bewegen** (1 BP); **aktives Sonar** je Fregatte (0 BP) – findet nach Tiefe
  (15.7) und verrät die Fregatte dem U-Boot mit Peilung und Entfernung (bis 8 Hex); **Tauchpunkt** des Hubschraubers
  (1 BP, Sprung bis 4 Hex, ab Zug 2); **Bojenfeld** (1 BP): der Aufklärer fliegt zu einem Wasserfeld höchstens 2 Hex
  entfernt und wirft Bojen ab, die dort 3 Züge (Abwurfzug mitgezählt) wie eine Horchkette hören (Akustik 2 Hex, die
  Sprungschicht wirkt nicht); 2 Bojenfelder je Aufklärer; Bojen oder Kurs, nicht beides im selben Zug.
- Frist des U-Boots: gleiche Tiefe, Schleichfahrt ohne Bewegung; reicht die Batterie nicht, schnorchelt es auf
  Sehrohrtiefe bzw. taucht auf. Frist des Jägers: KI (wie 6).
- Wertung wie 3.3; Bestenliste „U-Jäger“ und „U-Boot“ getrennt von „Jäger gegen Gejagten“.

### 22.2 Gemeinsam gegen die KI (`gemeinsam`)

- **Spielstand**: Der Kern rechnet je Spielstand ein Schiff. `GemeinsamStand` koppelt deshalb **zwei Fahrten** (je Rolle
  eine) auf derselben Karte mit denselben Einheiten. Je Zug: erst der **Partner**, dann der **Geleitschutz**. Die KI
  entscheidet einmal (im ersten Teil) über ein **gemeinsames Gegnerlagebild**: je Seite die heißere Kette beider Fahrten,
  Kontakte beider; im zweiten Teil gelten dieselben Befehle (Einheiten stehen schon, Sensor- und Feuerbefehle bleiben).
  Danach übernehmen beide Fahrten die Einheiten (Orte, Munition, Verluste). Die Küste führt **je Schiff eine eigene
  Kette** (Entdeckung, Melden, Zuweisen, Abwehr rechnet jede Fahrt selbst). Eine Fahrt am Ziel oder versenkt wartet,
  die andere fährt weiter.
- **Rollen und Schiffe**: Geleitschutz Korvette/Fregatte. **Geleit**: der Geleitschutz fährt den Auftrag mit Versorger
  (15.2, der Versorger folgt automatisch), der Partner fährt das **U-Boot als Vorpostenjäger** (Durchbruch). Den
  Versorger als eigene Spielerrolle gibt es noch nicht. **Durchbruch zu zweit**: Partner Korvette, Fregatte oder
  U-Boot. Offene See: Durchbruch = Sperrlinie. Beide wählen Schiff und Ausrüstung nach dem Lagebrief (keine Aufstellung –
  die Küste stellt der Seed auf). Das U-Boot im Küstengewässer bekommt die Sprungschicht aus eigenem Unterseed.
- **Datenlink** (Befehl je Zug, 0 KP): wer sendet, hat **Abstrahlung +1** (Signatur). Senden **beide**, sieht jeder im
  nächsten Zug das Lagebild des anderen: dessen Marken (ohne Einheitenbezug – Waffen brauchen eigene Ortung), Peilungen
  und Kontaktmeldungen (als „Datenlink – Partner: …“, sie zählen nicht zur eigenen Kette). U-Boot nur mit Mast
  (Sehrohrtiefe oder aufgetaucht). Ohne Datenlink kennt jeder vom Partner nur Ort, Kurs, Rumpf, Tiefe, Fla-FK und Lage
  des Versorgers.
- **Fla-Schirm** (Befehl des Geleitschutzes, Standard an): liegen beide Schiffe am Ende ihrer Wege höchstens **2 Hex**
  auseinander, stehen die Fla-FK des Geleitschutzes dem Partner bei der Abwehr zur Verfügung (erst die eigenen, dann die
  des Geleitschutzes; verbrauchte fehlen ihm). Nicht, wenn der Partner im selben Zug selbst Luftabwehr schießt.
- **Frist**: die KI fährt das Schiff des Säumigen leise Richtung Ziel (Schleich- bzw. Marschfahrt, Abstrahlung still,
  U-Boot auf Sehrohrtiefe, schnorchelt bei schwacher Batterie; kein Feuer, kein Datenlink). Nach 3 verpassten Zügen gilt
  die Partie als aufgegeben.
- **Wertung gemeinsam**: Summe beider Fahrtwertungen (wie Solo). Beide am Ziel: volle Wertung, Sieg. Nur einer: halbe
  Wertung – bei Durchbruch zu zweit Sieg, bei Geleit nicht (beide müssen ankommen). Aufgabe: beide ohne Sieg, der
  Aufgebende 0, der andere die halbe eigene Fahrtwertung. Bestenliste „Gemeinsam“ (beide Rollen zusammen).
- **Nachrichten**: Vorlagen (Gehe still, Störe Radar ###, Brauche Fla-Schutz, Komme zu dir, Halte Abstand, Kontakt in
  Peilung ###, Warte auf dich, Datenlink an?) und Freitext. Der Server entfernt Steuer- und unsichtbare Zeichen, Links
  und Adressen, verdeckt Sperrwörter und kürzt auf 200 Zeichen; angezeigt wird nur Text. Höchstens 10 Nachrichten je
  10 Minuten und Partie, 60 je Stunde. Jede fremde Nachricht lässt sich melden; der Admin entfernt oder behält sie.
