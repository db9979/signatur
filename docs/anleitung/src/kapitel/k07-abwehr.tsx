import { Begriff, Beispiel, Bild, BildZeile, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { WarnzeitGrafik, atLeast } from "../grafiken.tsx";
import { R, TAEUSCH, decoyChance, pct, sgn } from "../daten.ts";

const D = R.defense;

/** Wahrscheinlichkeit, dass ein einzelner Flugkörper trifft. */
function treffer(warn: "lang" | "normal" | "kurz", radar: number, ir: number): number {
  const fla = warn === "lang" ? (1 - D.fla) ** D.flaPerMissile : 1;
  const tk = warn === "kurz" ? 0 : D.radarSeekerShare * decoyChance(radar, R) + (1 - D.radarSeekerShare) * decoyChance(ir, R);
  return fla * (1 - tk) * (1 - D.ciws);
}

export function K07Abwehr() {
  const salve = R.battery.salvo;
  const fall = [
    { t: "Radar 5, IR 3, Warnzeit kurz", p: treffer("kurz", 5, 3) },
    { t: "Radar 5, IR 3, Warnzeit normal", p: treffer("normal", 5, 3) },
    { t: "Radar 2, IR 2, Warnzeit normal", p: treffer("normal", 2, 2) },
    { t: "Radar 2, IR 2, Warnzeit lang", p: treffer("lang", 2, 2) },
  ];
  return (
    <Kapitel id="abwehr" titel="Abwehr" vorspann="Ist die Kette bis zum Ende gelaufen, kommt der Angriff: Flugkörper aus der Luft, Torpedos unter Wasser, Minen am Grund. Auch dann ist noch nicht alles verloren.">
      <BildZeile>
        <Bild name="anflug-handy" unter="Anflug: Flugkörper im Anflug, die Abwehr läuft." />
        <Bild name="anflug-rueckmeldung" unter="Rückmeldung: was jeder Abwehrschritt erreicht hat." breite={80} />
      </BildZeile>
      <H2 id="abwehr-warnzeit">Warnzeit</H2>
      <p>
        Wie viele Abwehrschritte du gegen einen Flugkörperanflug hast, hängt von der <Begriff>Warnzeit</Begriff> ab – also davon, wie früh du die Flugkörper siehst:
      </p>
      <WarnzeitGrafik />
      <p>
        Das ist die bittere Seite von „Abstrahlung still“: Ohne Radar siehst du den Anflug erst spät. Frei gesendet und weit weg vom Schützen ist die Warnzeit lang; wer still fährt oder näher als {D.shortMaxDist + 1} Felder am Schützen ist, hat nur noch die Nahbereichsabwehr.
      </p>

      <H2 id="abwehr-mittel">Die drei Abwehrschritte</H2>
      <table>
        <thead>
          <tr>
            <th>Mittel</th>
            <th>Wirkung je Flugkörper</th>
            <th className="z">Korvette</th>
            <th className="z">Fregatte</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>Fla-FK</b> (Fla)
            </td>
            <td>
              {pct(D.fla)} Abschuss, bis zu {D.flaPerMissile} je anfliegendem Flugkörper
            </td>
            <td className="z">{R.classes.korvette.flaFk}</td>
            <td className="z">{R.classes.fregatte.flaFk}</td>
          </tr>
          <tr>
            <td>
              <b>Täuschkörper</b>
            </td>
            <td>eine Salve je Angriff; lenkt jeden Flugkörper mit der Chance aus der Tabelle unten ab</td>
            <td className="z">{R.classes.korvette.decoys}</td>
            <td className="z">{R.classes.fregatte.decoys}</td>
          </tr>
          <tr>
            <td>
              <b>Nahbereich</b> (Schnellfeuerkanone)
            </td>
            <td>{pct(D.ciws)} Abschuss, einmal je Flugkörper</td>
            <td className="z">immer</td>
            <td className="z">immer</td>
          </tr>
        </tbody>
      </table>
      <p className="klein">
        Vorrat ohne Ausrüstung. „Zusätzliche Fla-FK“ bringt +{R.equipment.flaPlus}, „Zusätzliche Täuschkörper“ +{R.equipment.tkPlus} Salven.
      </p>

      <H2 id="abwehr-taeusch">Täuschkörper: Kleine Signatur täuscht besser</H2>
      <p>
        Ein <Begriff>Täuschkörper</Begriff> ist ein Köder aus Metallstreifen (gegen Radar) oder Leuchtsätzen (gegen Infrarot), der den Suchkopf des Flugkörpers anlocken soll. Das klappt umso besser, je weniger dein Schiff neben dem Köder auffällt. Etwa {pct(D.radarSeekerShare)} der Flugkörper suchen mit Radar, der Rest mit Infrarot; es zählt die passende Signatur in Richtung des Schützen.
      </p>
      <p>
        Die Regel: <b>
          {pct(D.decoyBase)} + {pct(D.decoyPerPoint)} für jeden Punkt, den die Signatur unter {D.decoyRef} liegt
        </b>{" "}
        (und entsprechend weniger darüber), begrenzt auf {pct(D.decoyMin)} bis {pct(D.decoyMax)}.
      </p>
      <table>
        <thead>
          <tr>
            <th>Signatur (Radar bzw. IR)</th>
            {TAEUSCH.map((t) => (
              <th key={t.sig} className="z">
                {t.sig}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Täuschkörper lenkt ab</td>
            {TAEUSCH.map((t) => (
              <td key={t.sig} className="z">
                <b>{pct(t.p)}</b>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <Merke titel="Die zweite Lehre">
        <p>Eine kleine Signatur hilft doppelt: Erst wirst du seltener gefunden, und wenn doch, wirken deine Täuschkörper viel besser. Beschichtung, Schleichfahrt, Bug zum Schützen und IR-Unterdrückung zahlen sich im Anflug noch einmal aus.</p>
      </Merke>
      <Beispiel titel={`Eine Salve mit ${salve} Flugkörpern`}>
        <p>So wahrscheinlich trifft jeder einzelne Flugkörper (gerechnet mit den Zahlen des Spiels):</p>
        <ul>
          {fall.map((f) => (
            <li key={f.t}>
              {f.t}: <b>{pct(f.p)}</b> – im Mittel {(f.p * salve).toFixed(1).replace(".", ",")} Treffer
            </li>
          ))}
        </ul>
      </Beispiel>

      <H2 id="abwehr-torpedo">Torpedos</H2>
      <p>
        Gegen Torpedos helfen weder Fla-FK noch Nahbereich. Bei Äußerster Fahrt weichst du mit {pct(D.torpedoEvade)} aus; der <b>Schlepptäuschkörper</b> (Ausrüstung) bringt +{pct(R.equipment.towedDecoy)}. Beides zusammen: {pct(Math.min(0.95, D.torpedoEvade + R.equipment.towedDecoy))}. Am besten bleibst du aber außerhalb der Torpedoreichweite eines U-Boots ({R.uboot.torpedoRange} Felder) – und leise. Wie sich das eigene U-Boot wehrt, steht in Kapitel {kap("schiffe")}.
      </p>

      <H2 id="abwehr-minen">Minen</H2>
      <p>
        Minen liegen verdeckt im Flachwasser und würfeln nicht über die Entfernung: Fährst du in ein vermintes Feld, trifft sie, wenn <b>2W6 + die größere von Magnetik und Akustik ≥ {R.mines.need}</b>. Jedes Feld würfelt höchstens einmal je Zug.
      </p>
      <table className="ganz">
        <thead>
          <tr>
            <th>größere von Magnetik/Akustik</th>
            {[1, 2, 3, 4, 5].map((v) => (
              <th key={v} className="z">
                {v}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Mine trifft mit</td>
            {[1, 2, 3, 4, 5].map((v) => (
              <td key={v} className="z">
                <b>{pct(atLeast(R.mines.need - v))}</b>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <Tipp>
        <p>
          Entmagnetisierung ({sgn(R.degauss.magnetik)} Magnetik) und Schleichfahrt ({sgn(R.speedMods.schleich.akustik)} Akustik) zusammen machen aus einer gefährlichen Durchfahrt eine harmlose.
        </p>
      </Tipp>
      <p>
        <b>Minen sind fair:</b> Sie liegen nur im Flachwasser, und der Lagebrief verschweigt oder erfindet <b>nie</b> ein Minenfeld – seine Fehler betreffen andere Einheiten. Nach einem Minentreffer gelten die flachen Nachbarfelder als vermint: Das Spiel setzt dort die Marke <b>„Minen?“</b> (<Begriff>Minen-Verdacht</Begriff>) und meldet es. Meide diese Felder oder fahre sie nur schleichend und entmagnetisiert.
      </p>

      <H2 id="abwehr-schaden">Schaden und Feuer</H2>
      <table>
        <thead>
          <tr>
            <th>Treffer durch</th>
            <th className="z">Rumpfpunkte</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Flugkörper</td>
            <td className="z">−{R.damage.missile}</td>
          </tr>
          <tr>
            <td>Torpedo</td>
            <td className="z">−{R.damage.torpedo}</td>
          </tr>
          <tr>
            <td>Mine</td>
            <td className="z">
              −{R.damage.mine} (eigenes U-Boot −{R.sub.damage.mine})
            </td>
          </tr>
        </tbody>
      </table>
      <ul>
        <li>
          Jeder Treffer setzt <b>Feuer an Bord</b>: IR {sgn(R.fire.ir)}, Sicht {sgn(R.fire.sicht)}, bis du es mit {R.fire.fightKp} KP löschst.
        </li>
        <li>Bei einem Drittel des Rumpfs oder weniger fährst du nur noch Schleichfahrt.</li>
        <li>Bei Rumpf 0 ist das Schiff gesunken – die Fahrt endet.</li>
      </ul>
      <Warnung titel="Brennendes Schiff">
        <p>Ein Feuer macht dich für Infrarot und Augen zum Leuchtturm – und senkt die Wirkung deiner IR-Täuschkörper. Löschen hat fast immer Vorrang vor allem anderen.</p>
      </Warnung>
    </Kapitel>
  );
}
