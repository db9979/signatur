# Vorlage: Spielerlebnis (0.6.0)

**Status: FREIGEGEBEN** (29.11.2026), alle Empfehlungen: Laufbahn wie vorgeschlagen, Ereignisse inkl. technischem Ausfall, Spieldaten standardmäßig an (abschaltbar, Hinweis beim ersten Start), Schnellfahrt mit eigener Bestenliste.
Mehrspieler (Punkt 5) folgt danach wie in `VORLAGE-MEHRSPIELER.md` freigegeben (dann 0.7.0 und 0.8.0).
Alle Zahlen sind Startwerte; Missionsziele der Simulation (REGELN 11) müssen erhalten bleiben.

## 1. Lehren aus der Fahrt

- Oben in der Nachbesprechung stehen **höchstens drei Lehren**, nach Wirkung geordnet (wie viele Kontakte bzw.
  Kettenschritte die Ursache hatte), dazu **ein Lob** für das, was gut lief.
- Jede Lehre nennt Zug, Ursache und was geholfen hätte, mit Knopf „Zug ansehen“ (springt in die Gegnersicht).
- Erkannt werden u. a.:

| Muster | Beispiel |
|---|---|
| Abstrahlung frei, Peilstation/Funkpeilung hatte dich | „Dein Radar sendete 6 Züge; die Peilstation hatte dich ab Zug 3.“ |
| Äußerste Fahrt und Akustik-Kontakte | „Bei Äußerster Fahrt hörte dich das U-Boot in Zug 5 und 6.“ |
| Breitseite zu bekanntem Radar | „Zug 4: Breitseite zum Radar auf 041 – Bug zeigen senkt Radar um 2.“ |
| Meldung ohne Haken | „Nach der Meldung in Zug 7 hätte ein Haken die Feuerlösung gebrochen.“ |
| Abwehr | „Täuschkörper wirken bei Radar 2 mit 55 %, bei Radar 4 nur mit 25 %.“ |
| U-Boot | „Schnorcheln in Zug 9 neben der Fregatte; unter der Schicht wärst du leiser gewesen.“ |
| Lagebrief | „Der Lagebrief nannte kein Schnellboot – es kam aus dem Fjordarm.“ |
| Zeit | „3 Züge Schleichfahrt zu Beginn kosteten am Ende die Zeit.“ |

- Die Lehren werden nur aus Fahrtprotokoll und Regeln berechnet (reine Funktion im Kern, getestet).

## 2. Laufbahn

- **Dienstgrade:** Fähnrich zur See → Leutnant zur See → Kapitänleutnant → Korvettenkapitän → Fregattenkapitän →
  Kapitän zur See → Flottillenadmiral.
- **Erfahrung** = Punkte der Fahrt; erstmals bestandene Mission/Schauplatz/Schiff +200; Tagesfahrt +100.

| Dienstgrad | Erfahrung | Schaltet frei |
|---|---|---|
| Fähnrich zur See | 0 | Korvette, Sund, Durchbruch, Leicht/Normal, Schnellfahrt |
| Leutnant zur See | 1 500 | Lauschposten, Fjord, Schwer |
| Kapitänleutnant | 4 000 | Fregatte, Minenlücke, Küste |
| Korvettenkapitän | 8 000 | Geleit, Inselkette, Feldzug |
| Fregattenkapitän | 14 000 | U-Boot (Sund, Fjord), Geleitzug abfangen |
| Kapitän zur See | 22 000 | Offene See mit Sperrlinie, Treffpunkt, Abschütteln |
| Flottillenadmiral | 35 000 | Auszeichnung und eigenes Abzeichen |

- **Tagesfahrt ist immer offen** (gleiche Chance für alle). Einführung zählt als erste Fahrt.
- Schalter **„Alles freischalten“** in den Einstellungen für Erfahrene (Standard aus; ohne Laufbahn-Erfahrung
  für die so gespielten, noch gesperrten Inhalte).
- **„Nächste Fahrt“** auf der Startseite: schlägt eine Fahrt vor (noch nicht bestanden, knapp gescheitert, neu
  freigeschaltet) mit kurzer Begründung.
- Bestehende Spieler: Erfahrung wird aus den gespeicherten Fahrtergebnissen nachberechnet.

## 3. Spannung in der Fahrt

### 3.1 Einsatzbefehl
Statt nur „Durchbruch“ ein kurzer Befehl im Funkspruch-Stil: **Lage** (vermuteter Feind, Wetter), **Auftrag**,
**Durchführung** (ein Hinweis), **Besonderes** (Nebenziel, Ereignis-Andeutung). Erfundene Orts- und
Schiffsnamen aus dem Startwert.

### 3.2 Ereignisse
Je Fahrt **0–2 Ereignisse** aus dem Startwert (Leicht höchstens 1), angekündigt als Funkspruch:

| Ereignis | Wirkung |
|---|---|
| Neuer Befehl | Ziel wird verlegt (höchstens 2 Hex), +1 Zug |
| Nebenziel | z. B. „Marke X aufklären“, „Fischer unbemerkt passieren“, „3 Züge Funkstille“ – Bonus +150, freiwillig |
| Verstärkung | ein weiterer Gegner erscheint ab Zug X, vorher eine Peilung als Warnung |
| Notruf | Handelsschiff in Not: Umweg mit Bonus +200 („Seemannschaft“), aber Sichtkontakt-Risiko |
| Technischer Ausfall | Radar 2 Züge aus oder Höchstfahrt Marsch für 2 Züge; Reparatur 2 KP |
| Wetterumschwung | wie heute, aber angekündigt |

- Ereignisse dürfen die Missionsziele nicht unmöglich machen (Prüfung beim Erzeugen); Simulation muss die
  Zielquoten halten (Nebenziele zählen nicht zum Erfolg).

## 4. Klangkulisse
Leise Dauerklänge: Wellen (nach Seegang), Maschine (nach Fahrt; U-Boot getaucht dumpf), Funkrauschen bei
Meldungen, Stille bei Funkstille; Alarm bei Gefahr. Alles per WebAudio erzeugt, eigene Lautstärke für Kulisse
und Signale, Standard: Kulisse leise an nach erster Berührung, abschaltbar.

## 6. Spielstand über das Konto
Angemeldet werden laufende Solo-Fahrt, Feldzug, Laufbahn, Auszeichnungen, Statistik und Einstellungen mit dem
Server abgeglichen. Offline läuft alles weiter lokal; beim nächsten Netz wird abgeglichen. Gilt der Stand auf zwei
Geräten gleichzeitig, gewinnt der neuere; vorher kommt eine Rückfrage „Stand von Gerät X übernehmen?“.

## 7. Spieldaten für die Balance
- Gesammelt je Fahrt **ohne Personenbezug**: Version, Schiff, Stufe, Mission, Schauplatz, Ergebnis, Züge,
  abgebrochen ja/nein, höchste Kette, Punkte. Keine Konto-ID, keine IP gespeichert, keine Befehle.
- Admin-Seite **Statistik**: Erfolgsquote je Mission/Schauplatz/Schiff/Stufe im Vergleich zur Simulation,
  Abbruchquote, Zahl der Fahrten; Auffälligkeiten markiert (Abweichung > 15 Prozentpunkte).
- Schalter in den Einstellungen (siehe Entscheidung).

## 8. Schnellfahrt
Kurzer Modus für unterwegs: **8–10 Züge**, kleinere Karte (7 × 11), 3–4 Bedrohungen, je Schauplatz ein
Ausschnitt; alle freigeschalteten Schiffe. Eigene Bestenliste „Schnell“. Simulationsziele wie Normal.

## 9. Barrierefreiheit
- **Farbsehschwäche-Modus:** Signaturleisten und Warnstufen zusätzlich mit Mustern und in Blau/Orange statt
  Grün/Rot; Gefahr immer auch als Zeichen.
- **Schriftgröße** in drei Stufen, **hoher Kontrast**, **Bewegung reduzieren** als eigener Schalter (zusätzlich
  zur Systemeinstellung), Bildschirmleser-Texte für Karte und Lage.

## 10. Reihenfolge
0.6.0: 1, 2, 3, 8 (Kern + Oberfläche, Simulation) · parallel 4, 9 (nur Oberfläche) · 6, 7 (Server + Anbindung).
Danach Mehrspieler 0.7.0 (Jäger gegen Gejagten) und 0.8.0 (U-Boot gegen U-Jäger, Gemeinsam).
