import type { ReactNode } from "react";
import { H2, Kapitel } from "../bausteine.tsx";
import { R, pct } from "../daten.ts";

const FRAGEN: [string, ReactNode][] = [
  ["Brauche ich ein Konto?", "Nein. Solo, Tagesfahrt, Feldzug und Auszeichnungen gehen ohne Konto und offline. Ein Konto brauchst du nur für Bestenliste, Freunde und Benachrichtigungen."],
  ["Wo ist mein Spielstand?", "Im Browser auf diesem Gerät. Ein anderer Browser oder ein anderes Gerät kennt ihn nicht. Löschst du die Website-Daten, ist er weg."],
  ["Warum wurde mein alter Spielstand verworfen?", "Ändern sich die Regeln grundlegend, passen alte Stände nicht mehr. Das Spiel sagt dir dann Bescheid und startet frisch."],
  ["Warum sehe ich den Gegner nicht?", "Du siehst nur, was du wissen kannst: Lagebrief, eigene Sichtungen, Peilungen. Vermutete Marken sind gestrichelt mit „?“. Die ganze Wahrheit zeigt die Nachbesprechung."],
  ["Warum ist „Äußerste“ gesperrt?", <>Äußerste Fahrt geht nur durch Tiefwasser. Bei hohem Seegang ist höchstens Marsch möglich, bei schwerem Schaden (Rumpf ≤ ⅓) nur noch Schleich.</>],
  ["Warum wurde mein Befehl abgelehnt?", "Meist fehlen Kommandopunkte, das Ziel ist zu weit für die Fahrstufe, oder (U-Boot) die Batterie reicht nicht. Die Meldung sagt, was nicht passt."],
  ["Die Kette sagt „ruhig“, trotzdem kam ein Angriff. Wieso?", "„ruhig“ heißt nur: keine Hinweise. Stille Sensoren (U-Boot, Fischer) bemerkst du nicht, solange sie nicht handeln. Die Gegnersicht zeigt, wann sie dich hatten."],
  ["Stimmt der Lagebrief?", `Auf Leicht ja. Auf Normal ist ${R.brief.errors.normal} Angabe falsch, auf Schwer sind es ${R.brief.errors.schwer}: Ein Gegner fehlt oder ist erfunden.`],
  ["Was bringt der Lehrmodus?", "Er zeigt in der Risiko-Vorschau die Wahrscheinlichkeit jedes Sensors in Prozent. Ohne ihn siehst du nur gering/mittel/hoch. Er ändert nichts an den Regeln und an der Wertung."],
  ["Warum ist die Tagesfahrt schon „gefahren“?", "Jede Tagesfahrt gibt es einmal am Tag. Ab Mitternacht deutscher Zeit wartet die nächste."],
  ["Kann ich eine Fahrt wiederholen?", "Ja: Gleicher Startwert und gleiche Wahl ergeben dieselbe Lage. In der Nachbesprechung gibt es „Nochmal“ (nicht bei der Tagesfahrt)."],
  ["Ist die Anleitung aktuell?", "Sie wird bei jeder neuen Version aus den Regeln des Spiels und mit frischen Bildern neu erzeugt. Versionsnummer und Datum stehen unten auf jeder Seite."],
];

const GLOSSAR: [string, string][] = [
  ["2W6", "Zwei sechsseitige Würfel; Summe 2 bis 12."],
  ["Abschattung", "Land zwischen Sensor und Schiff blockiert Sicht und Radar."],
  ["Abstrahlung", "Was das eigene Schiff sendet (Radar, Funk). Frei, Begrenzt oder Still."],
  ["Aktivsonar", "Sonar, das selbst Schall aussendet – findet auch leise Ziele, verrät aber den Sender."],
  ["Bezugspeilung", "Gewählte Richtung, zu der das Spiel die Lage (Bug, schräg, Breitseite) anzeigt."],
  ["Bordgeschütz", "Kanone gegen nahe Schnellboote und Fischer; verrät den eigenen Ort."],
  ["ESM", "Empfänger für fremde Radar- und Funksignale; liefert Peilungen."],
  ["Feuerlösung", "Die Waffe kennt Ort und Bewegung des Ziels genau genug zum Schießen (Kettenglied „Zuweisen“)."],
  ["Fla-FK", "Flugabwehr-Flugkörper: schießen anfliegende Flugkörper ab."],
  ["Haken", `Kurswechsel um mindestens ${R.haken.minTurnDeg}° über mindestens ${R.haken.minHex} Felder nach einer Meldung; macht sie wertlos.`],
  ["Kette", "Die fünf Schritte des Gegners vom Entdecken bis zum Treffer: Erfassen, Verfolgen, Melden, Zuweisen, Wirkung."],
  ["Kommandopunkte (KP)", "Je Zug verfügbare Punkte für Maßnahmen."],
  ["Lage", "Winkel zwischen eigenem Kurs und Richtung zum Sensor: Bug/Heck, schräg, Breitseite."],
  ["Lagebrief", "Bild der Lage vor dem Auslaufen; kann Fehler enthalten."],
  ["MAD", "Magnetsensor eines Flugzeugs, findet getauchte U-Boote aus der Nähe."],
  ["Nahbereichsabwehr", `Schnellfeuerkanone gegen Flugkörper in letzter Sekunde, ${pct(R.defense.ciws)} je Flugkörper.`],
  ["Peilung", "Richtung in Grad (000 = Nord, 090 = Ost)."],
  ["Schnorcheln", "U-Boot auf Sehrohrtiefe saugt Luft an und lädt die Batterie – laut."],
  ["Schwelle", "Wert, den der Entdeckungswurf erreichen muss."],
  ["Seed (Startwert)", "Wort, aus dem Karte, Gegner und Wetter entstehen."],
  ["Signatur", "Spur eines Schiffs: Radar, Infrarot, Akustik, Magnetik, Sicht, Abstrahlung."],
  ["Sprungschicht", "Grenze zwischen Wasserschichten, die Schall ablenkt; schützt tief getauchte U-Boote."],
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
      <p>Signatur kommt ohne eigene Tastenkürzel aus – alles geht mit Tippen oder Klicken. Nützlich sind:</p>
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
            <td>Blatt oder Bildkarte schließen</td>
            <td>„Ausblenden“ / ×</td>
            <td>
              <kbd>Esc</kbd>
            </td>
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
