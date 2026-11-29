# Glossar: ein Name je Sache

Verbindlich für alle sichtbaren Texte: Meldungen des Spielkerns (`packages/signatur-core`), App-Texte
(`apps/signatur`), Mail-Vorlagen (`apps/server`) und die Anleitung. Interne Schlüssel (`ThreatType`, `variant`,
`data-testid`, Speicherschlüssel, `Message.event.art`) bleiben, wie sie sind – das Glossar regelt nur, was
Spieler lesen.

**Prüfung:** Die Varianten in Backticks der Spalte „nicht verwenden“ prüfen `packages/signatur-core/test/glossar.test.ts`
und `apps/signatur/test/glossar.test.ts` (dort auch die Anleitung unter `docs/anleitung/src`) (Werkzeug: `node scripts/glossar.ts`). `Wort` heißt ganzes Wort mit genau
dieser Schreibung, `Wort*` heißt jedes Wort, das so beginnt. Ausnahmen stehen unten mit Begründung.
Varianten ohne Backticks sind Regeln, die der Test nicht prüfen kann (Bedeutung hängt vom Satz ab).

## Seiten und Einheiten

| Begriff (Mehrzahl) | Bedeutung | nicht verwenden |
|---|---|---|
| **Küste** | Die Gegnerseite: alle Sensoren, Leitstellen und Waffen, die das eigene Schiff jagen. In Einführungen beim ersten Auftreten „der Gegner (die Küste)“, danach „die Küste“ oder „der Gegner“. In der Partie führt der Jäger die Küste. | `Feind*`, `feindlich*`, `Küstenseite`, `Gegnerseite` |
| **Gegner** (Gegner) | Die Gegenseite allgemein; im Einzelspiel die Küste, in der Partie der andere Kapitän. | „Feind“ (siehe Küste) |
| **Seefernaufklärer** (Seefernaufklärer) | Flugzeug der Küste: fliegt Streifen, sucht mit Radar und Auge; in der U-Jagd wirft er Bojenfelder und trägt MAD. | `Flugzeug*`, `Aufklärungsflugzeug*`, `Flieger`, `Seeaufklärer*`, `Patrouillenflugzeug*` |
| **Hubschrauber** (Hubschrauber) | Drehflügler: U-Jagd-Hubschrauber der Küste oder eigener Bordhubschrauber. | `Heli`, `Helikopter*` |
| **Aufklärer** (Aufklärer) | Oberbegriff für Seefernaufklärer und U-Jagd-Hubschrauber – nur, wenn beide gemeint sind (Ziele der Luftabwehr, Signaturleiste). Ist nur einer gemeint, steht sein Name. | „Aufklärer“ für den Seefernaufklärer allein |
| **Schnellboot** (Schnellboote) | Schnelles Boot der Küste mit kurzen Flugkörpern. | `S-Boot*` |
| **Handelsschiff** (Handelsschiffe) | Ziviles Schiff: Deckung auf offener See, unzuverlässiger Melder, im Geleitzug Ziel. | `Frachter*` |
| **Peilstation** (Peilstationen) | Landstation der Küste: hört Abstrahlung und liefert nur eine Peilung, ab hoher Abstrahlung einen Ort. | `Peiler` |
| **Funkpeilstelle** (Funkpeilstellen) | Peilstation auf offener See mit großer Reichweite; hört nur freie Abstrahlung. Der Meldungskopf „FUNKPEILUNG:“ ist die eigene Funkaufklärung, keine Einheit. | `Funkpeilung` (für die Einheit) |
| **Peilempfänger** | Sensor der Küste, der Abstrahlung hört (Peilstation, Funkpeilstelle, Küstenradar). | „Empfänger“ allein, „Peilung“ als Sensorname |
| **Jäger** / **Gejagter** | Rollen in „Jäger gegen Gejagten“: der Jäger führt die Küste, der Gejagte fährt das Schiff. | `Verteidiger`, `Angreifer` |
| **U-Jäger** / **U-Boot** | Rollen in „U-Boot gegen U-Jäger“. | `U-Boot-Jäger` |
| **Geleitschutz** / **Partner** | Rollen in „Gemeinsam“: der Geleitschutz hält den Fla-Schirm, der Partner fährt voraus. | `Begleitschutz`, `Eskorte*`, `Geleitschiff*` |

## Sensoren und Kette

| Begriff (Mehrzahl) | Bedeutung | nicht verwenden |
|---|---|---|
| **Peilung** (Peilungen) | Eine Richtung in Grad zu einer Quelle – kein Gerät, kein Ort. | „Peilung“ als Name einer Station (dann Peilstation) |
| **Radar** | Aktiver Sensor (eigenes Radar, Küstenradar, Feuerleitradar). Senden erhöht die Abstrahlung. | `Radargerät*` |
| **ESM** | Der eigene Empfänger: hört fremdes Radar und gibt dessen Peilung, sendet selbst nicht. Beim ersten Auftreten „ESM (eigener Empfänger)“. | `Radarwarner*`, `RWR` |
| **Kette** (Ketten) | Was die Küste braucht, um zu treffen; je Seite ein Stand von 0 bis 5. | `Kill-Chain`, `Killchain`, `Wirkkette` |
| **Kettenglieder** | Immer **Erfassen → Verfolgen → Melden → Zuweisen → Wirkung** (Stufen 1–5). | `Zielzuweisung`, `Zielerfassung`, „Entdecken“, „Orten“ als Glied |
| **Abstrahlung** | Was das Schiff selbst sendet (Radar, Funk); Stufen Frei, Begrenzt, Still. | `Emission*`, `EMCON` |
| **Gegnersicht** | Ansicht der Nachbesprechung: was die Küste wann gesehen hat. | `Feindsicht`, `Gegneransicht`, `Feindlage` |

## Schiff und Befehle

| Begriff (Mehrzahl) | Bedeutung | nicht verwenden |
|---|---|---|
| **Haltung** | Alle Einstellungen eines Zugs: Fahrt, Abstrahlung, Lage zur Bedrohung, Maßnahmen. | `Posture`, `Gefechtshaltung` |
| **Äußerste Fahrt** | Höchste Fahrtstufe (neben Schleich- und Marschfahrt). | „Schnellfahrt“ für die Fahrtstufe |
| **Kommandopunkte (KP)** | Punkte des eigenen Schiffs je Zug für Maßnahmen und Waffen. | `Aktionspunkt*`, `Handlungspunkt*` |
| **Befehlspunkte (BP)** | Punkte des Jägers je Zug in der Partie. | „Kommandopunkte“ für den Jäger |
| **Täuschkörper** (Täuschkörper) | Abwehr gegen anfliegende Flugkörper (Salven); Schlepptäuschkörper gegen Torpedos. Kurzform nur „Täuschk.“ in engen Anzeigen. | `Täusch.`, `Chaff`, `Düppel`, `Decoy*`, `Scheinziel*` |
| **Luftabwehr** | Eigene Waffe gegen Aufklärer: Fla-FK mit Feuerleitradar (braucht Abstrahlung Frei). | `Flugabwehr`, `Flak` |
| **Fla-FK** (Fla-FK) | Flugkörper der Luftabwehr; auch in der Abwehr gegen anfliegende Flugkörper. Fla-Schirm: Schutz des Partners. | `Flugabwehr-FK`, `Flugabwehr-Flugkörper`, `Fla-Flugkörper`, `Fla-Rakete*`, `Flugabwehrrakete*`, `Fla` |
| **Seezielflugkörper** (Seezielflugkörper) | Eigene Waffe gegen Schiffe (Ausrüstung). Kurzform nur „SZFK“ in engen Anzeigen. | `Seeziel-FK`, `Anti-Schiff*`, `Seezielrakete*` |
| **Flugkörper** (Flugkörper), **FK** | Waffe der Küste (Batterie, Schnellboot, Zerstörer). | `Rakete*` |

## Fahrt, Partie und Laufbahn

| Begriff (Mehrzahl) | Bedeutung | nicht verwenden |
|---|---|---|
| **Fahrt** (Fahrten) | Ein Einzelspiel von Start bis Ziel. | `Runde` (für eine Fahrt) |
| **Lagebrief** (Lagebriefe) | Was vor der Fahrt über die Küste bekannt ist (mit Fehlern je Stufe). | `Briefing*`, `Lagebericht*`, `Einsatzbesprechung` |
| **Einsatzbefehl** (Einsatzbefehle) | Funkspruch mit dem Auftrag zu Beginn der Fahrt. | `Einsatzauftrag`, `Marschbefehl` |
| **Nachbesprechung** | Auswertung nach Fahrt oder Partie, mit Gegnersicht. | `Debriefing`, `Nachbetrachtung` |
| **Partie** (Partien) | Mehrspieler-Spiel per Briefwechsel. | `Match`, `Duell*`, `Mehrspielerspiel` |
| **Tagesfahrt** (Tagesfahrten) | Die Fahrt des Tages, für alle gleich. | `Tagesaufgabe*`, `Tagesmission*`, `Daily` |
| **Schnellfahrt** (Schnellfahrten) | Kurze Spielart: kleine Karte, 8 bis 10 Züge. | `Kurzfahrt*`, `Schnellspiel*` |
| **Feldzug** (Feldzüge) | Folge von Fahrten mit gleichem Schiff, Werft dazwischen. | `Kampagne*` |
| **Werft** | Zwischen den Fahrten eines Feldzugs: reparieren, auffüllen, ausrüsten. | `Dock`, `Hafenwerft` |
| **Dienstgrad** (Dienstgrade) | Stufe der Laufbahn, steigt mit Erfahrung. | „Rang“ für die Laufbahn |
| **Rang** | Bewertung einer Fahrt (Schatten, Lotse, Kommandant …). | „Dienstgrad“ für die Fahrtbewertung |
| **Erfahrung** | Was Fahrten für die Laufbahn bringen. | `XP`, `Erfahrungspunkt*`, `EP` |

## Ausnahmen der Prüfung

| Datei | Text | Begründung |
|---|---|---|
| `packages/signatur-core/src/events.ts` | `quelle: "Funkpeilung"` | Quelle der Verstärkungsmeldung „FUNKPEILUNG: …“ ist die eigene Funkaufklärung, nicht die Funkpeilstelle der Küste; der Wert wird nicht angezeigt. |

Neue Ausnahmen hier mit Datei, Text und Begründung eintragen und in `scripts/glossar.ts` (`AUSNAHMEN`) ergänzen.
