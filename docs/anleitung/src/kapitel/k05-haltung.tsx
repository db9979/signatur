import { Begriff, Beispiel, Bild, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { R, pct, sgn } from "../daten.ts";

const S = R.speedMods;
const EQ = R.equipment;

export function K05Haltung() {
  return (
    <Kapitel id="haltung" titel="Haltung und Maßnahmen" vorspann="Deine Haltung ist alles, was du jeden Zug neu einstellst: wie schnell du fährst, was du sendest, wie du zum Gegner liegst. Dazu kommen Maßnahmen, die Kommandopunkte kosten. Kosten- und wirkungslos ist nichts davon.">
      <Bild name="haltung" breite={95} unter="Haltung am PC: Fahrt und Abstrahlung." />

      <H2 id="haltung-fahrt">Fahrt</H2>
      <table>
        <thead>
          <tr>
            <th>Fahrstufe</th>
            <th className="z">Felder</th>
            <th className="z">Radar</th>
            <th className="z">IR</th>
            <th className="z">Akustik</th>
            <th className="z">Sicht</th>
            <th>Bemerkung</th>
          </tr>
        </thead>
        <tbody>
          {(["schleich", "marsch", "aeusserste"] as const).map((k) => (
            <tr key={k}>
              <td>
                <b>{k === "schleich" ? "Schleich" : k === "marsch" ? "Marsch" : "Äußerste"}</b>
              </td>
              <td className="z">{R.speeds[k]}</td>
              <td className="z">{sgn(S[k].radar)}</td>
              <td className="z">{sgn(S[k].ir)}</td>
              <td className="z">{sgn(S[k].akustik)}</td>
              <td className="z">{sgn(S[k].sicht)}</td>
              <td>{k === "schleich" ? "kaum Kielwasser, leise" : k === "marsch" ? "keine Auf- oder Abschläge" : "Bugwelle, Kielwasser, laut – nur durch Tiefwasser"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul>
        <li>
          <b>Äußerste Fahrt</b> geht nur, wenn der ganze Weg im <Begriff>Tiefwasser</Begriff> liegt. Im Flachwasser und in Engstellen fährst du höchstens {R.speeds.marsch} Felder.
        </li>
        <li>
          Bei hohem <b>Seegang</b> ist höchstens Marschfahrt möglich. Ist der Rumpf auf ein Drittel oder weniger gefallen, nur noch Schleichfahrt.
        </li>
        <li>Fahrt kostet keine Kommandopunkte. Beim U-Boot kostet sie Batterie (Kapitel {kap("schiffe")}).</li>
      </ul>

      <H2 id="haltung-abstrahlung">Abstrahlung</H2>
      <p>
        <Begriff>Abstrahlung</Begriff> ist alles, was du selbst aussendest – vor allem dein Radar. Sie ist die einzige Signatur, die allein von deiner Wahl abhängt.
      </p>
      <table>
        <thead>
          <tr>
            <th>Einstellung</th>
            <th className="z">Abstrahlung</th>
            <th className="z">eigenes Radar</th>
            <th>Folgen</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>Frei</b>
            </td>
            <td className="z">{R.emission.frei.abstrahlung}</td>
            <td className="z">{R.emission.frei.ownRadar} Felder</td>
            <td>Du siehst Schiffe und Aufklärer weit, und die Warnzeit gegen Flugkörper kann „lang“ sein. Aber Peilstationen orten dich, ab Abstrahlung {R.sensors.peilstation.fixFrom} sogar mit Ort.</td>
          </tr>
          <tr>
            <td>
              <b>Begrenzt</b>
            </td>
            <td className="z">{R.emission.begrenzt.abstrahlung}</td>
            <td className="z">{R.emission.begrenzt.ownRadar} Feld</td>
            <td>Nur Navigationsradar. Guter Mittelweg, auf offener See oft die beste Wahl.</td>
          </tr>
          <tr>
            <td>
              <b>Still</b>
            </td>
            <td className="z">{R.emission.still.abstrahlung}</td>
            <td className="z">aus</td>
            <td>Nur horchen und schauen (Ausguck {R.ownSight} Felder). Peilstationen hören nichts – aber die Warnzeit gegen Flugkörper ist immer „kurz“.</td>
          </tr>
        </tbody>
      </table>
      <p>
        Auch mit stillem Radar bekommst du Hinweise: Dein <Begriff>ESM</Begriff> (ein Empfänger, der fremde Radare und Funk hört) peilt jeden Gegner, der selbst sendet – etwa ein tastendes Küstenradar oder das Feuerleitradar einer Batterie. Diese Peilungen erscheinen als Linien auf der Karte.
      </p>

      <H2 id="haltung-lage">Lage und Bezugspeilung</H2>
      <p>
        Ein Schiff ist lang und schmal. Von vorn oder hinten wirft es viel weniger Radar zurück als von der Seite. Das Spiel berechnet für jeden Sensor die <Begriff>Lage</Begriff> aus deinem Kurs und der Richtung zum Sensor:
      </p>
      <ul>
        <li>
          <b>Bug/Heck</b> (Sensor höchstens {R.aspect.bugMaxDeg}° vor oder hinter dir): Radar <b>{sgn(R.aspect.bug)}</b>.
        </li>
        <li>
          <b>Breitseite</b> (zwischen {R.aspect.breitMinDeg}° und {R.aspect.breitMaxDeg}° zur Seite): Radar <b>{sgn(R.aspect.breit)}</b>.
        </li>
        <li>
          <b>Schräg</b> (dazwischen): kein Auf- oder Abschlag.
        </li>
      </ul>
      <p>
        Die <Begriff>Bezugspeilung</Begriff> ist die Richtung, auf die du achten willst. Tippst du eine Marke an, wird ihre Richtung zur Bezugspeilung; das Spiel zeigt dann, welche Lage dein geplanter Weg dazu ergibt. So kannst du den Weg so wählen, dass der Bug zum gefährlichsten Radar zeigt.
      </p>
      <Beispiel>
        <p>Das Küstenradar liegt genau im Norden, und du willst nach Nordosten. Fährst du erst ein Feld nach Norden und dann nach Osten, zeigst du im ersten Zug den Bug (Radar {sgn(R.aspect.bug)}), im zweiten aber die Breitseite (Radar {sgn(R.aspect.breit)}). Besser: den Ostschlag hinter Land legen.</p>
      </Beispiel>

      <H2 id="haltung-massnahmen">Maßnahmen und Kommandopunkte</H2>
      <p>
        Jedes Schiff hat <b>{R.classes.korvette.kp} Kommandopunkte (KP)</b> je Zug. Sie verfallen am Zugende; sparen kannst du sie nicht.
      </p>
      <table>
        <thead>
          <tr>
            <th>Maßnahme</th>
            <th className="z">KP</th>
            <th>Wirkung</th>
            <th>braucht</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>IR-Unterdrückung</td>
            <td className="z">{R.irSuppression.kp}</td>
            <td>IR {sgn(R.irSuppression.ir)} (Wasser-Sprühnebel kühlt Abgas und Rumpf)</td>
            <td>–</td>
          </tr>
          <tr>
            <td>Abdunkeln</td>
            <td className="z">0</td>
            <td>Sicht {sgn(R.darken.sicht)} – nur nachts, am Tag wirkungslos</td>
            <td>Nacht</td>
          </tr>
          <tr>
            <td>Entmagnetisierung</td>
            <td className="z">{R.degauss.kp}</td>
            <td>Magnetik {sgn(R.degauss.magnetik)} – gegen Minen und Magnetsensoren</td>
            <td>Entmagnetisierungsanlage</td>
          </tr>
          <tr>
            <td>Stören</td>
            <td className="z">{EQ.jam.kp}</td>
            <td>Kette {sgn(EQ.jam.chain)} bei jeder Seite mit Radarsensor in Reichweite; gestörte Radare würfeln diesen Zug nicht über Radar oder Abstrahlung. Dafür Abstrahlung {EQ.jam.abstrahlung}.</td>
            <td>Störsender</td>
          </tr>
          <tr>
            <td>Bordhubschrauber</td>
            <td className="z">{EQ.heli.kp}</td>
            <td>Einmal je Fahrt: zeigt alle Gegner außer Minen im Umkreis von {EQ.heli.range} Feldern als Marke. Im Startzug Radar {sgn(EQ.heli.radar)}, Sicht {sgn(EQ.heli.sicht)}.</td>
            <td>Bordhubschrauber</td>
          </tr>
          <tr>
            <td>Bordgeschütz</td>
            <td className="z">{R.gun.kp}</td>
            <td>
              Auf ein selbst gesichtetes Schnellboot oder einen Fischer bis {R.gun.range} Felder, Treffer {pct(R.gun.hit)}. Mündungsfeuer: Sicht {sgn(R.gun.sicht)} in diesem Zug.
            </td>
            <td>eigene Sichtung aus dem letzten Zug</td>
          </tr>
          <tr>
            <td>Brand bekämpfen</td>
            <td className="z">{R.fire.fightKp}</td>
            <td>
              Löscht das Feuer an Bord (das sonst IR {sgn(R.fire.ir)} und Sicht {sgn(R.fire.sicht)} kostet).
            </td>
            <td>Feuer an Bord</td>
          </tr>
        </tbody>
      </table>
      <Bild name="blatt-massnahmen-handy" legende={{ kp: "Freie Kommandopunkte.", ir: "IR-Unterdrückung.", abdunkeln: "Abdunkeln.", entmag: "Entmagnetisierung.", heli: "Bordhubschrauber.", brand: "Brand bekämpfen." }} />
      <Warnung titel="Geschütz verrät dich">
        <p>
          Ein getroffener Fischer meldet nichts mehr (sein Funkmast ist zerstört), ein Schnellboot schießt nicht mehr. Aber in diesem Zug leuchtest du mit Sicht {sgn(R.gun.sicht)}. Schieße nur, wenn die Kette sonst ohnehin gleich reißt – oder wenn sonst niemand in Sichtweite ist.
        </p>
      </Warnung>
      <Merke>
        <p>Was dauerhaft wirkt (Beschichtung, Abgaskühlung, entkoppelte Maschinen), kommt aus der Ausrüstung. Was nur einen Zug wirkt (IR-Unterdrückung, Entmagnetisierung, Stören), kostet KP. Plane die KP für den Zug, in dem es darauf ankommt.</p>
      </Merke>
      <Tipp>
        <p>IR-Unterdrückung lohnt vor allem, wenn ein Anflug droht: Etwa {pct(1 - R.defense.radarSeekerShare)} der Flugkörper suchen mit Infrarot, und je kleiner deine IR-Signatur, desto besser wirken die Täuschkörper (Kapitel {kap("abwehr")}).</p>
      </Tipp>
    </Kapitel>
  );
}
