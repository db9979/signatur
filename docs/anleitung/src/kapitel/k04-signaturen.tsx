import { Begriff, Beispiel, Bild, H2, KapVerweis, Kapitel, Merke, Tipp } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { FormelGrafik, WurfTabelle, atLeast } from "../grafiken.tsx";
import { ALL_UNITS, R, SIG_KEYS, SIG_NAMES, pct, sgn, unitInfo, type SigKey } from "../daten.ts";

const S = R.speedMods;
const W = R.weather;
const EQ = R.equipment;

/** Was eine Signatur erhöht bzw. senkt – jede Zahl aus den Regeln. */
const HOCH: Record<SigKey, string[]> = {
  radar: [`Äußerste Fahrt ${sgn(S.aeusserste.radar)}`, `Breitseite zum Sensor ${sgn(R.aspect.breit)}`, `Hubschrauberstart ${sgn(EQ.heli.radar)}`, "U-Boot: aufgetaucht, Schnorcheln"],
  ir: [`Äußerste Fahrt ${sgn(S.aeusserste.ir)}`, `Feuer an Bord ${sgn(R.fire.ir)}`],
  akustik: [`Äußerste Fahrt ${sgn(S.aeusserste.akustik)}`, "gut tragender Schallbereich (offene See)", `U-Boot: Schnorcheln ${sgn(R.sub.snorkel.akustik)}, eigener Torpedo ${sgn(R.sub.torpedo.akustik)}`],
  magnetik: ["– (fest, Stahlrumpf)"],
  sicht: [`Äußerste Fahrt ${sgn(S.aeusserste.sicht)} (Bugwelle)`, `Feuer an Bord ${sgn(R.fire.sicht)}`, `Bordgeschütz ${sgn(R.gun.sicht)}`, `Hubschrauberstart ${sgn(EQ.heli.sicht)}`],
  abstrahlung: [`Abstrahlung Frei = ${R.emission.frei.abstrahlung}`, `Begrenzt = ${R.emission.begrenzt.abstrahlung}`, `Stören = ${EQ.jam.abstrahlung}`],
};
const RUNTER: Record<SigKey, string[]> = {
  radar: [`Schleichfahrt ${sgn(S.schleich.radar)}`, `Bug/Heck zum Sensor ${sgn(R.aspect.bug)}`, `Beschichtung ${sgn(EQ.ram.radar)}`, `Seegang ${sgn(W.seegang.radar)}`, `Regenschauer ${sgn(R.open.rain.radar)}`, `Handelsschiff-Schatten ${sgn(R.open.shadow.radar)}`],
  ir: [`Schleichfahrt ${sgn(S.schleich.ir)}`, `IR-Unterdrückung ${sgn(R.irSuppression.ir)}`, `Abgaskühlung ${sgn(EQ.abgas.ir)}`, `Dunst ${sgn(W.dunst.ir)}`, `Regenschauer ${sgn(R.open.rain.ir)}`],
  akustik: [`Schleichfahrt ${sgn(S.schleich.akustik)}`, `Entkoppelte Maschinen ${sgn(EQ.entkopplung.akustik)}`, `Seegang ${sgn(W.seegang.akustik)}`, `Handelsschiff-Schatten ${sgn(R.open.shadow.akustik)}`, `U-Boot unter der Sprungschicht ${sgn(R.sub.layerAkustik)} (gegen Schiffssonar)`],
  magnetik: [`Entmagnetisierung ${sgn(R.degauss.magnetik)} (mit Anlage)`],
  sicht: [`Nacht ${sgn(R.night.enemySicht)}`, `Abdunkeln nachts ${sgn(R.darken.sicht)}`, `Dunst ${sgn(W.dunst.sicht)}`, `Regenschauer ${sgn(R.open.rain.sicht)}`, `Handelsschiff-Schatten ${sgn(R.open.shadow.sicht)}`],
  abstrahlung: [`Still = ${R.emission.still.abstrahlung}`, "U-Boot getaucht: immer still"],
};
const BILD: Record<SigKey, string> = {
  radar: "Wie stark dein Schiff Radarwellen zurückwirft – Größe, Form, Bugwelle.",
  ir: "Wärme: Abgas, Schornstein, Maschinen, Feuer.",
  akustik: "Lärm unter Wasser: Schrauben, Maschinen, Strömung.",
  magnetik: "Störung des Erdmagnetfelds durch den Stahlrumpf.",
  sicht: "Was ein Auge oder eine Kamera sieht: Umriss, Bugwelle, Lichter.",
  abstrahlung: "Was du selbst sendest: Radar und Funk.",
};

function nutzer(k: SigKey): string {
  const name = SIG_NAMES[k];
  return ALL_UNITS.filter((u) => {
    const i = unitInfo(u);
    return [...i.ship, ...i.sub].some((l) => l.sig === name);
  })
    .map((u) => unitInfo(u).name)
    .join(", ");
}

export function K04Signaturen() {
  const thr = R.threshold.normal;
  const bsp = { radar: R.classes.fregatte.radar, dist: 3 };
  const need = thr - bsp.radar + bsp.dist;
  const needBug = thr - (bsp.radar + R.aspect.bug) + bsp.dist;
  return (
    <Kapitel id="signaturen" titel="Die Signaturen" vorspann={`${SIG_KEYS.length} Spuren verraten dein Schiff. Jede hat einen Wert von ${R.sig.min} bis ${R.sig.max}, jeder gegnerische Sensor nutzt bestimmte davon. Wer weiß, welcher Sensor welche Spur liest, kann gezielt kleiner werden.`}>
      <H2 id="sig-arten">Die sechs Arten</H2>
      <table>
        <thead>
          <tr>
            <th>Signatur</th>
            <th>Was ist das?</th>
            <th className="z">Korvette</th>
            <th className="z">Fregatte</th>
            <th className="z">U-Boot*</th>
          </tr>
        </thead>
        <tbody>
          {SIG_KEYS.map((k) => (
            <tr key={k}>
              <td>
                <b>{SIG_NAMES[k]}</b>
              </td>
              <td>{BILD[k]}</td>
              <td className="z">{k === "abstrahlung" ? "Haltung" : R.classes.korvette[k]}</td>
              <td className="z">{k === "abstrahlung" ? "Haltung" : R.classes.fregatte[k]}</td>
              <td className="z">{k === "abstrahlung" ? "Haltung" : k === "magnetik" ? R.classes.uboot.magnetik : R.sub.depths.aufgetaucht[k as "radar"]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="klein">* U-Boot aufgetaucht. Getaucht gelten eigene Werte (Kapitel {kap("schiffe")}). Abstrahlung hängt allein von deiner Haltung ab.</p>

      <H2 id="sig-tabelle">Was erhöht, was senkt – und wer hört zu?</H2>
      <table>
        <thead>
          <tr>
            <th>Signatur</th>
            <th>erhöht durch</th>
            <th>gesenkt durch</th>
            <th>genutzt von</th>
          </tr>
        </thead>
        <tbody>
          {SIG_KEYS.map((k) => (
            <tr key={k}>
              <td>
                <b>{SIG_NAMES[k]}</b>
              </td>
              <td>{HOCH[k].join("; ")}</td>
              <td>{RUNTER[k].join("; ")}</td>
              <td>{nutzer(k)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Die Werte werden immer auf {R.sig.min} bis {R.sig.max} begrenzt. Feuer, Geschütz und Hubschrauber wirken nur in dem Zug, in dem sie passieren; Ausrüstung wirkt die ganze Fahrt.
      </p>

      <H2 id="sig-leiste">Die Signaturleiste</H2>
      <p>
        Die Signaturleiste zeigt, wie groß jede Signatur <b>im nächsten Zug</b> sein wird – mit der Haltung, die du gerade eingestellt hast. So siehst du sofort, was eine Änderung bringt, bevor du den Zug ausführst. Der helle Teil ist der Grundwert, Aufschläge und Abzüge durch Fahrt, Maßnahmen und Wetter sind getrennt zu sehen.
      </p>
      <Bild name="signaturleiste" breite={110} unter="Signaturleiste: sechs Balken mit dem Wert im nächsten Zug." />

      <H2 id="sig-wurf">Der Entdeckungswurf</H2>
      <p>Jeder Sensor, der dich erreichen kann, würfelt in jedem Zug einmal:</p>
      <FormelGrafik />
      <ul>
        <li>
          <b>Würfel:</b> zwei sechsseitige Würfel (<Begriff>2W6</Begriff>), also 2 bis 12. Mittlere Ergebnisse (6, 7, 8) sind viel häufiger als 2 oder 12.
        </li>
        <li>
          <b>Signatur:</b> die passende Signatur in Richtung dieses Sensors. Nutzt ein Sensor mehrere (das Küstenradar etwa Radar und Abstrahlung), zählt die größere.
        </li>
        <li>
          <b>Entfernung:</b> in Feldern. Bei der Peilstation zählt sie nur {R.sensors.peilstation.distFactor === 0.5 ? "halb" : `×${R.sensors.peilstation.distFactor}`}, bei der Funkpeilung nur ein Viertel – Funk und Radar hört man weit.
        </li>
        <li>
          <b>Schwelle:</b> hängt von der Schwierigkeit ab (Leicht {R.threshold.leicht}, Normal {R.threshold.normal}, Schwer {R.threshold.schwer}) und steigt bei manchen Missionen und Schauplätzen etwas (Kapitel {kap("missionen")}).
        </li>
        <li>
          <b>Reichweite und Sicht:</b> Außerhalb seiner Reichweite würfelt ein Sensor gar nicht. Viele Sensoren brauchen freie Sicht: <Begriff>Land</Begriff> dazwischen schirmt ab (<Begriff>Abschattung</Begriff>). Flugzeuge und Satelliten sehen über Land hinweg.
        </li>
      </ul>
      <p>So oft gelingt der Wurf auf Normal (Schwelle {thr}) – je nachdem, wie weit deine Signatur über der Entfernung liegt:</p>
      <WurfTabelle schwelle={thr} />
      <Beispiel titel="Rechenbeispiel">
        <p>
          Eine Fregatte (Radar {bsp.radar}) fährt in Marschfahrt quer zu einem Küstenradar in {bsp.dist} Feldern Entfernung, Schwelle {thr}. Der Wurf braucht {thr} − {bsp.radar} + {bsp.dist} = <b>{need}</b> – das gelingt in <b>{pct(atLeast(need))}</b> der Fälle. Dreht sie den Bug zum Radar (Radar {sgn(R.aspect.bug)}), braucht der Wurf {needBug}: nur noch <b>{pct(atLeast(needBug))}</b>.
        </p>
      </Beispiel>
      <Merke>
        <p>Jeder Punkt Signatur und jedes Feld Abstand zählt gleich viel. Ein Punkt weniger senkt die Chance des Gegners im mittleren Bereich um rund ein Sechstel bis ein Viertel.</p>
      </Merke>
      <Tipp titel="Lehrmodus">
        <p>
          Im Lehrmodus (Menü → Einstellungen) zeigt die Risiko-Vorschau die Wahrscheinlichkeit jedes Sensors in Prozent. Ohne Lehrmodus siehst du nur „gering“, „mittel“ oder „hoch“. In der Nachbesprechung stehen die Prozente immer dabei (<KapVerweis id="nachbesprechung" />).
        </p>
      </Tipp>
      <Bild name="risiko" breite={110} unter="Risiko-Vorschau: welcher Sensor dich im nächsten Zug wahrscheinlich bemerkt." />
    </Kapitel>
  );
}
