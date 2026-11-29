import type { ReactNode } from "react";
import { H2, Kapitel } from "../bausteine.tsx";
import { R, pct } from "../daten.ts";

const FRAGEN: [string, ReactNode][] = [
  ["Brauche ich ein Konto?", "Nein. Solo, Tagesfahrt, Feldzug, Laufbahn und Auszeichnungen gehen ohne Konto und offline. Ein Konto brauchst du für Bestenliste, Freunde, Benachrichtigungen und den Spielstand auf mehreren Geräten."],
  ["Wo ist mein Spielstand?", "Im Browser auf diesem Gerät. Mit Konto wird er abgeglichen und geht auf jedem Gerät weiter, auf dem du angemeldet bist. Ohne Konto kennt ihn ein anderer Browser nicht; löschst du die Website-Daten, ist er weg."],
  ["Warum ist eine Mission gesperrt?", "Neue Spieler beginnen als Fähnrich zur See; Schiffe, Schauplätze, Missionen und der Feldzug kommen mit den Dienstgraden dazu (Kapitel 14). Das Schloss nennt den Dienstgrad. Wer alles sofort spielen will, schaltet in den Einstellungen „Alles freischalten“ ein – gesperrte Inhalte bringen dann keine Erfahrung."],
  ["Wie breche ich eine Fahrt ab?", "Menü (☰) → „Fahrt abbrechen“ und die Rückfrage bestätigen. Die Fahrt zählt dann als abgebrochen. Willst du nur kurz zum Start, nimm „◀“ oder die Zurück-Taste: Die Fahrt bleibt gespeichert."],
  ["Was heißt „Liegen bleiben“?", "Du hast kein Zielfeld gewählt. Führst du den Zug so aus, bleibt das Schiff, wo es ist – Haltung und Maßnahmen gelten trotzdem."],
  ["Warum wurde mein alter Spielstand verworfen?", "Ändern sich die Regeln grundlegend, passen alte Stände nicht mehr. Das Spiel sagt dir dann Bescheid und startet frisch."],
  ["Warum sehe ich den Gegner nicht?", "Du siehst nur, was du wissen kannst: Lagebrief, eigene Sichtungen, Peilungen. Vermutete Marken sind gestrichelt mit „?“. Die ganze Wahrheit zeigt die Nachbesprechung."],
  ["Warum ist „Äußerste“ gesperrt?", <>Äußerste Fahrt geht nur durch Tiefwasser. Bei hohem Seegang ist höchstens Marsch möglich, bei schwerem Schaden (Rumpf ≤ ⅓) nur noch Schleich.</>],
  ["Warum wurde mein Befehl abgelehnt?", "Meist fehlen Kommandopunkte, das Ziel ist zu weit für die Fahrstufe, oder (U-Boot) die Batterie reicht nicht. Der Grund steht über dem Ausführen-Knopf. Beim U-Boot warnt die Kopfzeile, sobald die Batterie knapp wird."],
  ["Die Kette zeigt keine Hinweise, trotzdem kam ein Angriff. Wieso?", "„Keine Hinweise“ heißt nur: Du weißt von nichts. Stille Sensoren (U-Boot, Fischer) bemerkst du nicht, solange sie nicht handeln. Die Gegnersicht zeigt, wann sie dich hatten."],
  ["Stimmt der Lagebrief?", `Auf Leicht ja. Auf Normal ist ${R.brief.errors.normal} Angabe falsch, auf Schwer sind es ${R.brief.errors.schwer}: Ein Gegner fehlt oder ist erfunden.`],
  ["Was bringt der Lehrmodus?", "Er zeigt in der Risiko-Vorschau die Wahrscheinlichkeit jedes Sensors in Prozent. Ohne ihn siehst du nur gering/mittel/hoch. Er ändert nichts an den Regeln und an der Wertung."],
  ["Warum ist die Tagesfahrt schon „gefahren“?", "Jede Tagesfahrt gibt es einmal am Tag. Ab Mitternacht deutscher Zeit wartet die nächste."],
  ["Kann ich eine Fahrt wiederholen?", "Ja: Gleicher Startwert und gleiche Wahl ergeben dieselbe Lage. In der Nachbesprechung gibt es „Gleiche Fahrt nochmal“ (nicht bei der Tagesfahrt)."],
  ["Ist die Anleitung aktuell?", "Sie wird bei jeder neuen Version aus den Regeln des Spiels und mit frischen Bildern neu erzeugt. Versionsnummer und Datum stehen unten auf jeder Seite."],
];

const GLOSSAR: [string, string][] = [
  ["2W6", "Zwei sechsseitige Würfel; Summe 2 bis 12."],
  ["Abschattung", "Land zwischen Sensor und Schiff blockiert Sicht und Radar."],
  ["Abstrahlung", "Was das eigene Schiff sendet (Radar, Funk). Frei, Begrenzt oder Still."],
  ["Aktivsonar", "Sonar, das selbst Schall aussendet – findet auch leise Ziele, verrät aber den Sender."],
  ["Bezugspeilung", "Gewählte Richtung, zu der das Spiel die Lage (Bug, schräg, Breitseite) anzeigt."],
  ["Bordgeschütz", "Kanone gegen nahe Schnellboote und Fischer; verrät den eigenen Ort."],
  ["Dienstgrad", "Stufe der Laufbahn, vom Fähnrich zur See bis zum Flottillenadmiral; schaltet Inhalte frei."],
  ["Einsatzbefehl", "Funkspruch zu Beginn der Fahrt: Lage, Auftrag, Durchführung, Besonderes."],
  ["Ereignis", "Änderung während der Fahrt: neuer Befehl, Nebenziel, Verstärkung, Notruf, Ausfall, Wetterumschwung."],
  ["Erfahrung", "Punkte für die Laufbahn: Punkte der Fahrt plus Zuschläge."],
  ["ESM", "Empfänger für fremde Radar- und Funksignale; liefert Peilungen."],
  ["Feuerlösung", "Die Waffe kennt Ort und Bewegung des Ziels genau genug zum Schießen (Kettenglied „Zuweisen“)."],
  ["Fla-FK", "Flugabwehr-Flugkörper: schießen anfliegende Flugkörper ab."],
  ["Haken", `Kurswechsel um mindestens ${R.haken.minTurnDeg}° über mindestens ${R.haken.minHex} Felder nach einer Meldung; macht sie wertlos.`],
  ["Kette", "Die fünf Schritte des Gegners vom Entdecken bis zum Treffer: Erfassen, Verfolgen, Melden, Zuweisen, Wirkung."],
  ["Kommandopunkte (KP)", "Je Zug verfügbare Punkte für Maßnahmen."],
  ["Lage", "Winkel zwischen eigenem Kurs und Richtung zum Sensor: Bug/Heck, schräg, Breitseite."],
  ["Lageband", "Schmale Leiste über der Karte (Handy): Kette, wichtigste Warnung, Auftragsplakette."],
  ["Lagebrief", "Bild der Lage vor dem Auslaufen; kann Fehler enthalten."],
  ["Lehren", "Bis zu drei Hinweise in der Nachbesprechung, was dich am meisten gekostet hat."],
  ["MAD", "Magnetsensor eines Flugzeugs, findet getauchte U-Boote aus der Nähe."],
  ["Minen-Verdacht", "Marke „Minen?“ auf flachen Nachbarfeldern nach einem Minentreffer."],
  ["Nahbereichsabwehr", `Schnellfeuerkanone gegen Flugkörper in letzter Sekunde, ${pct(R.defense.ciws)} je Flugkörper.`],
  ["Peilung", "Richtung in Grad (000 = Nord, 090 = Ost)."],
  ["Schnellfahrt", `Kurze Fahrt auf kleiner Karte (${R.schnell.cols}×${R.schnell.rows}) mit ${R.schnell.turnsMin}–${R.schnell.turnsMax} Zügen.`],
  ["Schnorcheln", "U-Boot auf Sehrohrtiefe saugt Luft an und lädt die Batterie – laut."],
  ["Schwelle", "Wert, den der Entdeckungswurf erreichen muss."],
  ["Seed (Startwert)", "Wort, aus dem Karte, Gegner und Wetter entstehen."],
  ["Signatur", "Spur eines Schiffs: Radar, Infrarot, Akustik, Magnetik, Sicht, Abstrahlung."],
  ["Sprungschicht", "Grenze zwischen Wasserschichten, die Schall ablenkt; schützt tief getauchte U-Boote."],
  ["tastet", "Dein ESM hört einen fremden Sender, der dich (noch) nicht erfasst hat – ein Hinweis, kein Kontakt."],
  ["Täuschkörper", "Köder gegen Radar- und Infrarot-Suchköpfe."],
  ["Überreichweite", "Wetterlage, in der Radarwellen weiter reichen (für beide Seiten)."],
  ["Warnzeit", "Wie früh ein Anflug bemerkt wird; bestimmt die Abwehrschritte."],
];

export function K17Fragen() {
  return (
    <Kapitel id="fragen" nr={17} titel="Häufige Fragen, Bedienung, Glossar">
      <H2 id="fragen-faq">Häufige Fragen</H2>
      <div className="teilbar">
        {FRAGEN.map(([f, a]) => (
          <div key={f} style={{ marginBottom: "2.4mm" }}>
            <p style={{ margin: 0 }}>
              <b>{f}</b>
            </p>
            <p style={{ margin: 0 }}>{a}</p>
          </div>
        ))}
      </div>
      <H2 id="fragen-tasten">Tasten und Gesten</H2>
      <p>
        Alles geht mit Tippen oder Klicken. Am PC kommt die Fahrt auch ganz ohne Maus aus (Kapitel 3, „Mit der Tastatur spielen“); <kbd>?</kbd> zeigt die Kürzel im Spiel.
      </p>
      <table className="ganz">
        <thead>
          <tr>
            <th>Aktion</th>
            <th>Handy</th>
            <th>PC</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Zielfeld wählen</td>
            <td>antippen</td>
            <td>anklicken</td>
          </tr>
          <tr>
            <td>Karte zoomen</td>
            <td>zwei Finger</td>
            <td>Mausrad</td>
          </tr>
          <tr>
            <td>Karte verschieben</td>
            <td>ziehen</td>
            <td>ziehen</td>
          </tr>
          <tr>
            <td>Ganze Karte</td>
            <td>doppeltippen</td>
            <td>Doppelklick oder „Ganze Karte“</td>
          </tr>
          <tr>
            <td>Ziel per Tastatur</td>
            <td>–</td>
            <td>
              Pfeiltasten, dann <kbd>Leertaste</kbd>
            </td>
          </tr>
          <tr>
            <td>Fahrt / Abstrahlung</td>
            <td>antippen</td>
            <td>
              <kbd>1</kbd>–<kbd>3</kbd> / <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd>
            </td>
          </tr>
          <tr>
            <td>Maßnahmen, Bezugspeilung, Lage</td>
            <td>Aktionsleiste, Marke, Lageband</td>
            <td>
              <kbd>M</kbd>, <kbd>B</kbd>, <kbd>L</kbd>
            </td>
          </tr>
          <tr>
            <td>Zug ausführen</td>
            <td>Knopf unten rechts</td>
            <td>
              <kbd>Enter</kbd>
            </td>
          </tr>
          <tr>
            <td>Blatt, Tafel oder Bildkarte schließen</td>
            <td>„Schließen ✕“, Karte antippen, Zurück-Taste</td>
            <td>
              <kbd>Esc</kbd>
            </td>
          </tr>
          <tr>
            <td>Eine Seite zurück</td>
            <td>„◀ …“ oben links, Zurück-Taste</td>
            <td>„◀ …“, Zurück im Browser</td>
          </tr>
          <tr>
            <td>Knöpfe erreichen</td>
            <td>–</td>
            <td>
              <kbd>Tab</kbd>, <kbd>Leertaste</kbd>/<kbd>Enter</kbd>
            </td>
          </tr>
        </tbody>
      </table>
      <H2 id="fragen-glossar">Glossar</H2>
      <table>
        <tbody>
          {GLOSSAR.map(([b, e]) => (
            <tr key={b}>
              <td style={{ width: "38mm" }}>
                <b>{b}</b>
              </td>
              <td>{e}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Kapitel>
  );
}
