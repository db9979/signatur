import { Bild, BildZeile, H2, Kapitel, Merke, Tipp } from "../bausteine.tsx";
import { AWARDS, R, STUFE_NAMEN, missionName, theaterName } from "../daten.ts";

const D = R.daily;
const C = R.campaign;
const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

export function K14Modi() {
  const woche = [1, 2, 3, 4, 5, 6, 0];
  return (
    <Kapitel id="modi" nr={14} titel="Tagesfahrt, Feldzug und Auszeichnungen" vorspann="Neben der freien Fahrt gibt es drei Dinge, die dich länger beschäftigen: jeden Tag eine neue Fahrt für alle, Feldzüge mit einem Schiff über mehrere Fahrten und Auszeichnungen für besondere Leistungen.">
      <H2 id="modi-tag">Tagesfahrt</H2>
      <p>
        Jeden Tag gibt es genau eine Tagesfahrt – für alle Spieler dieselbe. Der Tag wechselt um Mitternacht deutscher Zeit. Schiff und Schauplatz wechseln jeden Tag reihum ({D.classes.map((c) => R.classes[c].name).join(" → ")}; {D.theaters.map(theaterName).join(" → ")}), die Mission wird aus den passenden gezogen. Die Schwierigkeit hängt vom Wochentag ab:
      </p>
      <table className="ganz">
        <thead>
          <tr>
            {woche.map((w) => (
              <th key={w}>{TAGE[w]!.slice(0, 2)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {woche.map((w) => (
              <td key={w}>{STUFE_NAMEN[D.difficulty[w]!]}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <BildZeile>
        <Bild name="tagesfahrt-karte" unter="Die Tagesfahrt auf der Startseite." breite={80} />
        <Bild name="tagesfahrt-gefahren" unter="Nach der Fahrt: Ergebnistext zum Teilen." breite={80} />
      </BildZeile>
      <p>
        Jede Tagesfahrt kannst du einmal fahren. Danach zeigt die Startseite dein Ergebnis als Text zum Teilen, z. B. „Signatur 9.12. · {theaterName("inselkette")} · {missionName("durchbruch")} · Korvette · normal · Erfüllt in 11 Zügen · 0 Treffer · Kette ▁▁▂▃▂▁ max. 3 · 640 Punkte (Lotse)“. Die kleinen Balken zeigen die höchste Kette in jedem Zug. Mit Konto kannst du sie in die Bestenliste einreichen; dort zählt der erste Versuch.
      </p>

      <H2 id="modi-feldzug">Feldzug und Werft</H2>
      <p>
        Ein Feldzug sind <b>
          {C.minLegs} bis {C.maxLegs} Fahrten
        </b>{" "}
        mit demselben Schiff. Der Schauplatz wechselt reihum, die Missionen möglichst ohne Wiederholung. Das erste Drittel ist leicht, die letzte Fahrt (oder das letzte Viertel) schwer, dazwischen normal.
      </p>
      <ul>
        <li>
          <b>Was bleibt:</b> Schaden am Rumpf, Flugabwehr-FK und Täuschkörper (U-Boot: Torpedos, Geräuschtäuschkörper) und die Ausrüstung. Feuer wird gelöscht, die Batterie geladen.
        </li>
        <li>
          <b>Werftpunkte</b> nach jeder Fahrt: {C.points.base}, bei Erfolg +{C.points.success}, als Lotse +{C.points.lotse}, als Schatten +{C.points.schatten}. Übrige Punkte bleiben für später.
        </li>
        <li>
          <b>Werft:</b> 1 Punkt kauft 1 Rumpfpunkt, {C.costs.fla} Fla-FK, {C.costs.decoy} Täuschkörpersalve, {C.costs.torpedo} Torpedos oder {C.costs.gtk} Geräuschtäuschkörper. Ausrüstung kostet ihre Punkte (an Bord höchstens {R.equipment.points}); Ausbauen bringt nichts zurück.
        </li>
        <li>
          <b>Ende:</b> nach der letzten Fahrt oder wenn das Schiff sinkt. Endwertung = Summe der Fahrtwertungen + {C.bonus.perSuccess} je erfüllter Mission + {C.bonus.survived}, wenn das Schiff übersteht.
        </li>
      </ul>
      <BildZeile>
        <Bild name="werft-handy" legende={{ punkte: "Werftpunkte und Kosten des Auftrags.", rumpf: "Rumpf reparieren.", fla: "Fla-FK nachladen.", fahrten: "Bisherige Fahrten des Feldzugs.", weiter: "Weiter zur nächsten Fahrt." }} />
        <Bild name="feldzug-stand" unter="Der laufende Feldzug auf der Startseite." breite={80} />
      </BildZeile>
      <Merke>
        <p>Im Feldzug zählt Überleben mehr als Tempo: Jeder Treffer fehlt dir in allen folgenden Fahrten. Repariere zuerst den Rumpf, dann den Abwehrvorrat.</p>
      </Merke>

      <H2 id="modi-auszeichnungen">Auszeichnungen und Statistik</H2>
      <p>Auszeichnungen gibt es nur für Messbares. Sie werden nach jeder Fahrt geprüft und bleiben in deinem Browser (mit Konto auch im Konto).</p>
      <table>
        <thead>
          <tr>
            <th>Auszeichnung</th>
            <th>Bedingung</th>
          </tr>
        </thead>
        <tbody>
          {AWARDS.map((a) => (
            <tr key={a.key}>
              <td>
                <b>{a.name}</b>
              </td>
              <td>
                {a.text.charAt(0).toUpperCase() + a.text.slice(1)}
                {a.missions ? ` (nur ${a.missions.map(missionName).join(", ")})` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Bild name="auszeichnungen-handy" legende={{ auszeichnungen: "Errungene Auszeichnungen.", statistik: "Statistik über alle Fahrten.", bestwerte: "Bestwerte je Schiff, Schwierigkeit und Mission." }} />
      <Tipp titel="Spürnase">
        <p>Für „Spürnase“ musst du jeden Gegner, den der Lagebrief verschwiegen hat, selbst aufklären – durch Sichtung, Radar, Sonar oder Hubschrauber. Auf Normal und Schwer lohnt sich dafür der Bordhubschrauber.</p>
      </Tipp>
    </Kapitel>
  );
}
