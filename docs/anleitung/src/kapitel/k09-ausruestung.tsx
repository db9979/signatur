import { Bild, BildZeile, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { R, equipKeysFor, pct, type EquipKey } from "../daten.ts";

const I = R.equipment.items;

/** Wirkung je Ausrüstung; wo die Regeln eine Zahl haben, aus den Regeln. */
function wirkung(k: EquipKey): string {
  if (k === "ubGtk") return `+${R.sub.gtkPlus} Geräuschtäuschkörper; je Torpedoangriff einer, Ausweichen +${pct(R.sub.evade.gtk)}`;
  if (k === "ubBatterie") return `Batterie +${R.sub.batteryPlus} (${R.sub.battery} → ${R.sub.battery + R.sub.batteryPlus})`;
  if (k === "ubTorpedo") return `+${R.sub.torpedoPlus} Torpedos (${R.sub.torpedoes} → ${R.sub.torpedoes + R.sub.torpedoPlus})`;
  if (k === "ubAntenne") return `eigenes Sonar +${R.sub.sonar.antenne} Felder`;
  if (k === "schlepptk") return `Ausweichen gegen Torpedos +${pct(R.equipment.towedDecoy)}`;
  if (k === "flaPlus") return `+${R.equipment.flaPlus} Fla-FK`;
  if (k === "tkPlus") return `+${R.equipment.tkPlus} Salven Täuschkörper`;
  return I[k].text;
}

function Liste({ keys }: { keys: EquipKey[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Ausrüstung</th>
          <th className="z">Punkte</th>
          <th>Wirkung</th>
        </tr>
      </thead>
      <tbody>
        {keys.map((k) => (
          <tr key={k}>
            <td>
              <b>{I[k].name}</b>
            </td>
            <td className="z">{I[k].cost}</td>
            <td>{wirkung(k)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const PAKETE: { fuer: string; keys: EquipKey[]; warum: string }[] = [
  { fuer: "Erste Fahrten, Durchbruch (Schiffe)", keys: ["ram", "entkopplung", "entmag", "tkPlus", "schlepptk"], warum: "Leiser und kleiner auf dem Radar, Entmagnetisierung fürs Flachwasser, Reserven gegen Flugkörper und Torpedo." },
  { fuer: "Lauschposten (Schiffe)", keys: ["ram", "abgas", "entkopplung", "tkPlus"], warum: "Stillliegen heißt: Signaturen dauerhaft senken; nichts, was aktiv eingesetzt werden muss." },
  { fuer: "Minenlücke (Korvette)", keys: ["ram", "entkopplung", "entmag", "minensonar"], warum: "Minenmeidesonar zeigt Minen nebenan, Entmagnetisierung und leise Maschinen lassen die übrigen kalt." },
  { fuer: "Geleit (Schiffe)", keys: ["ram", "flaPlus", "tkPlus", "schlepptk", "entmag"], warum: "Der Versorger fällt auf – Abwehrvorrat schützt beide, deine Fla-FK decken auch ihn." },
  { fuer: "Offene See (Schiffe)", keys: ["ram", "abgas", "entkopplung", "tkPlus"], warum: "Der Gegner sieht weit; dauerhaft kleine Signaturen und Täuschkörper gegen den Zerstörer." },
  { fuer: "Wer sehen will", keys: ["heli", "ram", "entkopplung", "tkPlus"], warum: "Der Hubschrauber deckt einmal alles in der Nähe auf – gut auf Normal und Schwer, wenn der Lagebrief lügt." },
  { fuer: "U-Boot allgemein", keys: ["ubAnechoic", "ubBatterie", "ubGtk", "ubSchnorchel"], warum: "Leise, lange getaucht, Täuschkörper gegen Torpedos, und Schnorcheln ohne Radar- und IR-Aufschlag." },
  { fuer: "U-Boot Minenlücke", keys: ["ubAnechoic", "ubBatterie", "ubGtk", "entmag"], warum: "Die Lücke entmagnetisiert und schleichend anlaufen." },
  { fuer: "U-Boot Geleitzug abfangen", keys: ["ubAnechoic", "ubBatterie", "ubTorpedo", "ubGtk"], warum: "Mehr Torpedos für den Angriff, Täuschkörper für die Flucht." },
];

export function K09Ausruestung() {
  return (
    <Kapitel id="ausruestung" titel="Ausrüstung" vorspann={`Vor dem Auslaufen verteilst du ${R.equipment.points} Punkte. Jede Ausrüstung gibt es höchstens einmal; sie bleibt die ganze Fahrt an Bord. Gewählt wird nach dem Lagebrief – du weißt also schon ungefähr, was dich erwartet.`}>
      <BildZeile>
        <Bild name="ausruestung-handy" unter="Ausrüstung am Handy" />
        <Bild name="uboot-ausruestung-handy" unter="Ausrüstung des U-Boots" />
      </BildZeile>
      <H2 id="ausruestung-schiffe">Korvette und Fregatte</H2>
      <Liste keys={equipKeysFor("korvette")} />
      <H2 id="ausruestung-uboot">U-Boot</H2>
      <Liste keys={equipKeysFor("uboot")} />
      <Warnung titel="Nur wählbar, nicht automatisch">
        <p>Entmagnetisierungsanlage, Störsender und Bordhubschrauber schalten nur die Maßnahme frei. Einsetzen musst du sie im Zug selbst – und Entmagnetisieren und Stören kosten dann Kommandopunkte.</p>
      </Warnung>
      <H2 id="ausruestung-empfehlung">Empfehlungen je Mission</H2>
      <p>Diese Pakete haben sich in der Simulation bewährt (Kapitel {kap("taktik")} erklärt, warum). Alle kosten höchstens {R.equipment.points} Punkte.</p>
      <table>
        <thead>
          <tr>
            <th>Für</th>
            <th>Paket</th>
            <th className="z">Punkte</th>
            <th>Warum</th>
          </tr>
        </thead>
        <tbody>
          {PAKETE.map((p) => (
            <tr key={p.fuer}>
              <td>
                <b>{p.fuer}</b>
              </td>
              <td>{p.keys.map((k) => I[k].name).join(", ")}</td>
              <td className="z">{p.keys.reduce((s, k) => s + I[k].cost, 0)}</td>
              <td>{p.warum}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Merke>
        <p>Dauerhafte Signatursenkung (Beschichtung, Abgaskühlung, entkoppelte Maschinen) wirkt in jedem Zug und gegen jeden Sensor. Abwehrvorrat wirkt erst, wenn schon alles schiefgegangen ist. Im Zweifel: erst leise, dann wehrhaft.</p>
      </Merke>
      <Tipp titel="Im Feldzug">
        <p>Im Feldzug bleibt die Ausrüstung von Fahrt zu Fahrt an Bord. In der Werft kannst du nachrüsten oder ausbauen (ohne Erstattung) – höchstens {R.equipment.points} Punkte an Bord (Kapitel {kap("modi")}).</p>
      </Tipp>
    </Kapitel>
  );
}
