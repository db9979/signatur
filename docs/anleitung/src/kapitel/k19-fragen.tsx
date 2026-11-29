import type { ReactNode } from "react";
import { kap } from "../ordnung.ts";
import { H2, Kapitel } from "../bausteine.tsx";
import { R } from "../daten.ts";

const FRAGEN: [string, ReactNode][] = [
  ["Brauche ich ein Konto?", "Nein. Solo, Tagesfahrt, Feldzug, Laufbahn und Auszeichnungen gehen ohne Konto und offline. Ein Konto brauchst du für Bestenliste, Freunde, Benachrichtigungen und den Spielstand auf mehreren Geräten."],
  ["Wo ist mein Spielstand?", "Im Browser auf diesem Gerät. Mit Konto wird er abgeglichen und geht auf jedem Gerät weiter, auf dem du angemeldet bist. Ohne Konto kennt ihn ein anderer Browser nicht; löschst du die Website-Daten, ist er weg."],
  ["Warum ist eine Mission gesperrt?", `Neue Spieler beginnen als Fähnrich zur See; Schiffe, Schauplätze, Missionen und der Feldzug kommen mit den Dienstgraden dazu (Kapitel ${kap("modi")}). Das Schloss nennt den Dienstgrad. Wer alles sofort spielen will, schaltet in den Einstellungen „Alles freischalten“ ein – gesperrte Inhalte bringen dann keine Erfahrung.`],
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
  ["Warum zählt meine Tagesfahrt nicht für „Heute“?", "Für die Tagesliste zählt nur der erste Versuch, den du angemeldet und online begonnen hast (Start-Token). Ohne Konto, offline oder bei weiteren Versuchen zählt die Fahrt nur für die Bestwerte. Nach dem Einreichen sagt das Spiel, wofür sie gezählt hat."],
  ["Warum ist eine Waffe grau?", "Es fehlt ein Ziel aus eigener Ortung (höchstens einen Zug alt) in Reichweite, Vorrat oder Kommandopunkte – oder du hast in diesem Zug schon eine Waffe eingesetzt. Der Grund steht unter der Waffe."],
  ["Wo finde ich meine Partien?", "Menü → Partien. Oben stehen die, in denen du am Zug bist, mit ihrer Frist; „Du bist dran“ kommt auch als Mail oder Mitteilung."],
  ["Was passiert, wenn ich eine Frist verpasse?", "Der Zug wird für dich gegeben (Schiff hält still, Jäger und Partner übernimmt die KI). Nach drei verpassten Zügen gilt die Partie als aufgegeben."],
  ["Wie rufe ich eine Einführung noch einmal auf?", "Menü → Hilfe: „Einführung“ für die geführte erste Fahrt, „Kurze Einführungen“ für U-Boot, Waffen, Ereignisse, Feldzug, Schnellfahrt und jede Mehrspieler-Art, „Was ist neu“ für die letzten Änderungen."],
  ["Kann ich eine Fahrt wiederholen?", "Ja: Gleicher Startwert und gleiche Wahl ergeben dieselbe Lage. In der Nachbesprechung gibt es „Gleiche Fahrt nochmal“ (nicht bei der Tagesfahrt)."],
  ["Ist die Anleitung aktuell?", "Sie wird bei jeder neuen Version aus den Regeln des Spiels und mit frischen Bildern neu erzeugt. Versionsnummer und Datum stehen unten auf jeder Seite."],
];


export function K19Fragen() {
  return (
    <Kapitel id="fragen" titel="Häufige Fragen und Bedienung">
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
        Alles geht mit Tippen oder Klicken. Am PC kommt die Fahrt auch ganz ohne Maus aus (Kapitel {kap("tour")}, „Mit der Tastatur spielen“); <kbd>?</kbd> zeigt die Kürzel im Spiel.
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
    </Kapitel>
  );
}
