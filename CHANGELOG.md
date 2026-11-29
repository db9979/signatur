# Änderungen

Ablauf vor jedem Release: Version in `package.json` erhöhen, Eintrag hier, dann `npm run anleitung` (Anleitung als PDF
neu erzeugen und mit einchecken – `npm test` prüft, dass sie zur Version passt).

## 0.8.2 (29.11.2026)
- Ausrüstung: Seezielflugkörper, zusätzliche Leichttorpedos und Minen sind jetzt wählbar (fehlten in der Auswahl)
- Einheitliche Begriffe in allen Texten (Glossar, automatische Prüfung)
- Anleitung neu: 111 Seiten mit Kapiteln zu eigenen Waffen, Mehrspieler, Einführungen, Glossar und Admin-Betrieb

## 0.8.1 (29.11.2026)
- Sicherheit und Betrieb gehärtet (Ratenbegrenzung nur über die eingetragene Proxy-Adresse, Push nur an bekannte Dienste, Spieldaten mit Budget und Aufbewahrung, Bestenliste mit Start-Token für die Tagesfahrt, saubere Partie-Beendigung beim Löschen eines Kontos, Container-Grenzen und weitere Punkte)
- Fehlerberichte ohne Personenbezug im Admin-Bereich, Überwachung mit Mail an den Admin, Wächter-Skript für den Pi
- Kurze Einführungen für U-Boot, Waffen, Ereignisse, Feldzug, Schnellfahrt und jede Mehrspieler-Art; „Was ist neu“ nach Updates
- Ewige Bestenliste kennzeichnet frei gewählte Startwerte

## 0.8.0 (29.11.2026)
- Mehrspieler „U-Boot gegen U-Jäger“: U-Boot gegen Fregatte, Hubschrauber, Aufklärer mit Bojenfeld, Horchkette; aktives Sonar verrät die Fregatte
- Mehrspieler „Gemeinsam gegen die KI“: Geleit und Durchbruch zu zweit, Datenlink (gemeinsames Lagebild, lauter), Flugabwehr-Schirm, Funk mit Vorlagen und Freitext, Melden; gemeinsame Wertung
- Bestenlisten je Partie-Art; Admin: gemeldete Nachrichten

## 0.7.2 (29.11.2026)
- Werft im Feldzug lädt Seezielflugkörper, Leichttorpedos und Minen nach (Kosten in Werftpunkten, Vorschau nennt lohnende Waffen)
- Offene See: Hört eine Funkpeilung das Feuerleitradar, bricht ein Abschuss die Meldung nicht und Ersatz kommt schneller – Durchrasen mit Luftabwehr lohnt nicht mehr

## 0.7.1 (29.11.2026)
- Eigene Waffen: Luftabwehr gegen Aufklärer, Seezielflugkörper, U-Jagd vom eigenen Schiff, Minen legen (U-Boot) mit Nebenziel „Engpass sperren“
- Jeder Einsatz kann ein Kettenglied brechen, verrät aber den eigenen Ort; Folgen in Nachbesprechung und Lehren
- Mehrspieler: Waffenbefehle des Gejagten werden angenommen

## 0.7.0 (29.11.2026)
- Mehrspieler „Jäger gegen Gejagten“ als Briefwechsel: Partie anlegen (Kapitänsname oder Einladungslink/-code), Aufstellung des Jägers mit Punkten, Lagebrief aus der echten Aufstellung, gleichzeitige Züge mit Fristen (1/12/24/72 h)
- Jäger mit 3 Befehlspunkten (Sensoren, Bewegung, Aufklärer, Feuer frei, Scheinmeldung); bei Fristablauf übernimmt die KI bzw. das Schiff hält
- „Du bist dran“, Erinnerung, Einladung und Partie-Ende per Push und Mail; Revanche mit getauschten Rollen; Bestenlisten Jäger und Gejagter; Admin: laufende Partien
- Zunächst Korvette/Fregatte, Durchbruch, Sund/Fjord/Inselkette/Küste

## 0.6.3 (29.11.2026)
- Nacht und offene See: anfliegende Objekte, Torpedos und Zielmarken mit hellem Rand und größer, Kartenbeschriftungen mindestens 12 px und über der Nachtebene
- Klang: Signale gleich laut, kein Knacken beim Ein- und Ausblenden, Begrenzer, iPhone setzt den Ton nach Berührung fort und pausiert im Hintergrund

## 0.6.2 (29.11.2026)
- Handy: Knöpfe der Aktionsleiste ohne abgeschnittenen Text (kein Auswahlpunkt in der engen Leiste, gewählt am Rahmen erkennbar)
- Handy: Fahrt nutzt die volle Bildschirmhöhe, auch als App vom Home-Bildschirm und bei eingeklappter Browserleiste

## 0.6.1 (29.11.2026)
- Anleitung (PDF) für 0.6.0 aktualisiert: 84 Seiten, 101 Bilder; neu: Menü, Rückwege, Laufbahn, Lehren, Einsatzbefehl, Ereignisse, Schnellfahrt, Klang und Barrierefreiheit, Spielstand-Abgleich und Datenschutz

## 0.6.0 (29.11.2026)
- Fairness: Minen vorhersehbar (nie verschwiegen, „Minen?“ nach Treffer, Schaden 3), tödlicher Treffer wird gezeigt mit „Versenkt durch …“, leise Fahrt lohnt sich, Leicht mit echten Gefahrenmomenten
- Ehrliche Lage: „keine Hinweise – nicht sicher“, bloßes Tasten grau, Kettensprünge erklärt; U-Boot-Batterie warnt, Schnorcheln direkt neben der Tiefe
- Lehren aus der Fahrt, Laufbahn mit sieben Dienstgraden und Freischaltungen, „Nächste Fahrt“, Einsatzbefehl, Ereignisse und Nebenziele, Schnellfahrt mit eigener Bestenliste
- Bedienung nach Spieltest und UX-Prüfung: Menü hinter ☰, Zurück-Taste, Rückfragen vor Verlust, Karte frei, Rückmeldung nach der Animation, Blatt mit Reitern, Befehle in Ausführungsreihenfolge, Tastatur-Zielwahl, einheitliche Auswahlstile, mehr Kontrast
- Klangkulisse, Barrierefreiheit (Farbsehschwäche-Modus, Schriftgröße, Kontrast, Bewegung reduzieren)
- Spielstand-Abgleich über das Konto, anonyme Spieldaten (abschaltbar) mit Statistik im Admin-Bereich
- Anleitung als PDF (Menü und Startseite); Stand vor 0.6.0, die aktualisierte Fassung folgt mit 0.6.1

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
