import { Spielmarke, MarkIcon } from "../../../../apps/signatur/src/components/karte/Spielmarke.tsx";
import { defaultActivity } from "../../../../apps/signatur/src/lage/aktivitaet.ts";
import { splitUnit } from "../../../../apps/signatur/src/core.ts";
import { Bild, H2, Kapitel, Tipp } from "../bausteine.tsx";
import { ALL_UNITS, R, STUFEN, STUFE_NAMEN, unitInfo, type UnitKey } from "../daten.ts";
import type { SensorLine } from "../../../../apps/signatur/src/lage/einheiten.ts";

function sensoren(list: SensorLine[]): string {
  return list.map((l) => `${l.label === l.sig ? l.sig : `${l.label} (${l.sig})`} ${l.range} Felder${l.los ? "" : ", auch über Land"}`).join("; ");
}

/** In welchen Lagen kommt die Einheit vor? Aus den Gegnerlisten der Regeln. */
function vorkommen(k: UnitKey): string {
  const teile: string[] = [];
  const listen: [string, Record<string, { base: readonly string[]; extra: readonly string[] }>][] = [
    ["Küste gegen Schiffe", R.difficulty],
    ["Küste gegen U-Boot", R.subDifficulty],
    ["Offene See gegen Schiffe", R.openDifficulty],
    ["Offene See gegen U-Boot", R.openSubDifficulty],
  ];
  for (const [name, l] of listen) {
    const st = STUFEN.map((d) => (l[d]!.base.includes(k) ? STUFE_NAMEN[d] : l[d]!.extra.includes(k) ? `${STUFE_NAMEN[d]} (vielleicht)` : null)).filter(Boolean);
    if (st.length) teile.push(`${name}: ${st.join(", ")}`);
  }
  if (k === "geleitzug") teile.push("Mission „Geleitzug abfangen“ (Ziel des U-Boots)");
  if (k === "horchkette") teile.push("Mission „Durch die Sperrlinie“");
  if (k === "minenfeld") teile.push("Mission „Minenlücke“");
  return teile.join(" · ") || "–";
}

function Einheit({ k }: { k: UnitKey }) {
  const info = unitInfo(k);
  const { type, variant } = splitUnit(k);
  const act = defaultActivity(type, variant);
  const same = JSON.stringify(info.ship.map((l) => [l.sig, l.range, l.los])) === JSON.stringify(info.sub.map((l) => [l.sig, l.range, l.los]));
  return (
    <div className="einheit" id={`einheit-${k}`}>
      <div>
        <svg className="gross" viewBox="-15 -15 30 30" role="img" aria-label={`${info.name}, Draufsicht`}>
          <path d="M-15,8 q3.75,-2 7.5,0 t7.5,0 t7.5,0 t7.5,0 M-15,-9 q3.75,-2 7.5,0 t7.5,0 t7.5,0 t7.5,0" stroke="var(--sg-wave)" strokeWidth={0.5} fill="none" />
          <g transform="scale(1.3)">
            <Spielmarke k={k} still />
          </g>
        </svg>
        <div className="marken-reihe">
          <span>
            <MarkIcon k={k} className="" />
            sicher
          </span>
          <span>
            <MarkIcon k={k} look="vermutet" className="" />
            vermutet
          </span>
          {act && (
            <span>
              <MarkIcon k={k} activity={act} className="" />
              aktiv
            </span>
          )}
        </div>
      </div>
      <div>
        <h3>{info.name}</h3>
        <div className="art">{info.art}</div>
        <dl>
          {same || !info.sub.length ? (
            <>
              <dt>Erkennt</dt>
              <dd>{info.ship.length ? sensoren(info.ship) : "keinen Sensor – wirkt nur, wo du hinfährst"}</dd>
            </>
          ) : (
            <>
              <dt>gegen Schiffe</dt>
              <dd>{info.ship.length ? sensoren(info.ship) : "–"}</dd>
              <dt>gegen U-Boot</dt>
              <dd>{sensoren(info.sub)}</dd>
            </>
          )}
          <dt>Waffe</dt>
          <dd>{info.weapon}</dd>
          <dt>Vorkommen</dt>
          <dd>{vorkommen(k)}</dd>
        </dl>
        <div className="hilft">
          <b>Was hilft?</b>
          <ul>
            {info.help.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export function K11Gegner() {
  return (
    <Kapitel id="gegner" titel="Gegner-Handbuch" vorspann={`${ALL_UNITS.length} Einheiten können dir begegnen. Jede Karte zeigt, wie sie auf der Karte aussieht, was sie erkennt, wie weit sie reicht, womit sie schießt und was gegen sie hilft – dieselben Angaben wie die Bildkarten im Spiel.`}>
      <p>
        Gegner tragen einen roten Innenring. <b>Sicher</b> erkannte Marken sind klar gezeichnet, <b>vermutete</b> gestrichelt und blass mit „?“. Bewegt sich ein Zeichen – das Radar dreht, ein Seefernaufklärer kreist, Sonarwellen gehen aus –, weißt du, dass die Einheit gerade <b>aktiv</b> ist. Reichweiten zählen in Feldern; „auch über Land“ heißt, dass Land nicht abschirmt.
      </p>
      <Bild name="bildkarte-handy" breite={55} unter="Im Spiel: Bildkarte über „i“ an der gewählten Marke oder in der Legende." />
      <Tipp titel="Wer gehört zusammen?">
        <p>Landstationen, Aufklärer, Schnellboote, Fischer und die U-Jagd melden an „die Küste“ – eine gemeinsame Kette. Das gegnerische U-Boot führt seine eigene. Auf offener See gehören Zerstörer, Seefernaufklärer und Satelliten zu einer Seite.</p>
      </Tipp>
      <H2 id="gegner-liste">Die Einheiten</H2>
      <div className="teilbar" style={{ display: "grid", gap: "4mm" }}>
        {ALL_UNITS.map((k) => (
          <Einheit key={k} k={k} />
        ))}
      </div>
    </Kapitel>
  );
}
