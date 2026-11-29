// Glossar: die verbindlichen Begriffe aus docs/GLOSSAR.md (beim Bau gelesen, nicht abgeschrieben), danach weitere
// Fachbegriffe des Spiels, die dort nicht stehen (Einträge, die das Glossar schon erklärt, fallen weg).
import { Fragment } from "react";
import { H2, Kapitel } from "../bausteine.tsx";
import { GLOSSAR, R, pct } from "../daten.ts";

const WEITERE: [string, string][] = [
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
    ["Haken", `Kurswechsel um mindestens ${R.haken.minTurnDeg}° über mindestens ${R.haken.minHex} Felder nach einer Meldung; macht sie wertlos.`],
  ["Kette", "Die fünf Schritte des Gegners vom Entdecken bis zum Treffer: Erfassen, Verfolgen, Melden, Zuweisen, Wirkung."],
  ["Kommandopunkte (KP)", "Je Zug verfügbare Punkte für Maßnahmen."],
  ["Lage", "Winkel zwischen eigenem Kurs und Richtung zum Sensor: Bug/Heck, schräg, Breitseite."],
  ["Lageband", "Schmale Leiste über der Karte (Handy): Kette, wichtigste Warnung, Auftragsplakette."],
  ["Lagebrief", "Bild der Lage vor dem Auslaufen; kann Fehler enthalten."],
  ["Lehren", "Bis zu drei Hinweise in der Nachbesprechung, was dich am meisten gekostet hat."],
  ["MAD", "Magnetsensor des Seefernaufklärers, findet getauchte U-Boote aus der Nähe."],
  ["Minen-Verdacht", "Marke „Minen?“ auf flachen Nachbarfeldern nach einem Minentreffer."],
  ["Nahbereichsabwehr", `Schnellfeuerkanone gegen Flugkörper in letzter Sekunde, ${pct(R.defense.ciws)} je Flugkörper.`],
  ["Peilung", "Richtung in Grad (000 = Nord, 090 = Ost)."],
  ["Schnellfahrt", `Kurze Fahrt auf kleiner Karte (${R.schnell.cols}×${R.schnell.rows}) mit ${R.schnell.turnsMin}–${R.schnell.turnsMax} Zügen.`],
  ["Schnorcheln", "U-Boot auf Sehrohrtiefe saugt Luft an und lädt die Batterie – laut."],
  ["Schwelle", "Wert, den der Entdeckungswurf erreichen muss."],
  ["Startwert", "Wort, aus dem Karte, Gegner und Wetter entstehen; gleicher Startwert, gleiche Lage."],
  ["Signatur", "Spur eines Schiffs: Radar, Infrarot, Akustik, Magnetik, Sicht, Abstrahlung."],
  ["Sprungschicht", "Grenze zwischen Wasserschichten, die Schall ablenkt; schützt tief getauchte U-Boote."],
  ["tastet", "Dein ESM hört einen fremden Sender, der dich (noch) nicht erfasst hat – ein Hinweis, kein Kontakt."],
  ["Täuschkörper", "Köder gegen Radar- und Infrarot-Suchköpfe."],
  ["Überreichweite", "Wetterlage, in der Radarwellen weiter reichen (für beide Seiten)."],
  ["Warnzeit", "Wie früh ein Anflug bemerkt wird; bestimmt die Abwehrschritte."],
];

/** Kernwort eines Glossar-Begriffs („Kommandopunkte (KP)“ → „kommandopunkte“, „Jäger / Gejagter“ → beide). */
const kerne = (b: string) => b.split(/\s*[/,]\s*/).map((t) => t.replace(/\s*\(.*\)$/, "").trim().toLowerCase());
const BEKANNT = new Set(GLOSSAR.flatMap((a) => a.eintraege.flatMap((e) => kerne(e.begriff))));

export function K20Glossar() {
  const weitere = WEITERE.filter(([b]) => !kerne(b).some((k) => BEKANNT.has(k)));
  return (
    <Kapitel id="glossar" titel="Glossar" vorspann="Ein Name je Sache: So heißen die Dinge im Spiel, in den Mails und in dieser Anleitung. Die Abschnitte folgen dem Glossar des Spiels; danach kommen weitere Fachbegriffe.">
      {GLOSSAR.map((a, i) => (
        <Fragment key={a.abschnitt}>
          <H2 id={`glossar-${i + 1}`}>{a.abschnitt}</H2>
          <table>
            <tbody>
              {a.eintraege.map((e) => (
                <tr key={e.begriff}>
                  <td style={{ width: "42mm" }}>
                    <b>{e.begriff}</b>
                  </td>
                  <td>{e.bedeutung}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Fragment>
      ))}
      <H2 id="glossar-weitere">Weitere Begriffe</H2>
      <table>
        <tbody>
          {weitere.map(([b, e]) => (
            <tr key={b}>
              <td style={{ width: "42mm" }}>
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
