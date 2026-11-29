// Missionsziele auf der Karte (Spielerwissen): Zielfelder der aktuellen Phase aus objectiveTargets – Ausgang Nord,
// Lauschposten mit Fortschritt, Rückkehr Süd, Treffpunkt, erwarteter Geleitzug; dazu die im Lagebrief genannte
// Minenlücke („Lücke?“). Ganze Randreihen werden als Band gezeigt, einzelne Felder als Doppelring.
import type { GameState, Hex } from "../../core.ts";
import { knownEvents, objectiveTargets } from "../../core.ts";
import { S, center, hexPoints } from "../mapGeom.ts";

function isRow(s: GameState, hexes: Hex[]): number | null {
  if (hexes.length < 2) return null;
  const r = hexes[0]?.r ?? -1;
  return hexes.every((h) => h.r === r) && (r === 0 || r === s.map.rows - 1) ? r : null;
}

export function TargetsLayer({ state: s, w }: { state: GameState; w: number }) {
  const targets = objectiveTargets(s);
  const gap = s.objective?.gapHint ?? null;
  // Angekündigte Ereignisse mit Ort (Spielerwissen): Nebenziel, Notruf, erwartete Verstärkung
  const EV_LABEL: Partial<Record<string, string>> = { nebenziel: "Nebenziel", notruf: "Notruf", verstaerkung: "Verband?" };
  const evs = s.status === "laufend" ? knownEvents(s).filter((e) => e.ziel && EV_LABEL[e.art] && (e.stand === "geplant" || e.stand === "laeuft")) : [];
  return (
    <g pointerEvents="none" data-layer="ziele">
      {targets.map((t, i) => {
        const row = isRow(s, t.hexes);
        if (row !== null) {
          const y = center({ c: 0, r: row }).y;
          const north = row === 0;
          return (
            <g key={i} data-testid="ziel" data-ziel={t.label}>
              {t.hexes.map((h) => (
                <polygon key={`${h.c},${h.r}`} points={hexPoints(h, S * 0.92)} fill="var(--sg-moos)" fillOpacity={0.13} stroke="var(--sg-moos)" strokeWidth={0.45} strokeDasharray="1.4 1" />
              ))}
              {north ? (
                <text x={w / 2} y={7.5} textAnchor="middle" fontSize="5.5" fontWeight="600" fill="var(--sg-ink)">
                  ▲ {t.label}
                </text>
              ) : (
                <text x={w / 2} y={y + S * 0.35} textAnchor="middle" fontSize="4.6" fontWeight="700" fill="var(--sg-moos)" stroke="var(--sg-card)" strokeWidth={1.4} paintOrder="stroke">
                  ▼ {t.label}
                </text>
              )}
            </g>
          );
        }
        return t.hexes.map((h) => {
          const c = center(h);
          return (
            <g key={`${i}-${h.c},${h.r}`} data-testid="ziel" data-ziel={t.label}>
              <circle cx={c.x} cy={c.y} r={S * 0.86} fill="none" stroke="var(--sg-moos)" strokeWidth={1.1} />
              <circle cx={c.x} cy={c.y} r={S * 0.6} fill="var(--sg-moos)" fillOpacity={0.15} stroke="var(--sg-moos)" strokeWidth={0.5} strokeDasharray="1.2 0.8" />
              <text x={c.x} y={c.y - S * 1.05} textAnchor="middle" fontSize="4.2" fontWeight="700" fill="var(--sg-moos)" stroke="var(--sg-card)" strokeWidth={1.3} paintOrder="stroke">
                {t.label}
              </text>
            </g>
          );
        });
      })}
      {evs.map((e) => {
        const c = center(e.ziel as Hex);
        const warn = e.art === "verstaerkung";
        const col = warn ? "var(--sg-siegel)" : "var(--sg-messing)";
        return (
          <g key={e.id} data-testid="ereignis-marke" data-art={e.art}>
            <circle cx={c.x} cy={c.y} r={S * 0.82} fill="none" stroke={col} strokeWidth={0.9} strokeDasharray="1.6 1" />
            <text x={c.x} y={c.y + S * 1.4} textAnchor="middle" fontSize="4" fontWeight="700" fill={col} stroke="var(--sg-card)" strokeWidth={1.3} paintOrder="stroke">
              {EV_LABEL[e.art]}
            </text>
          </g>
        );
      })}
      {gap && s.status === "laufend" && (
        <g data-testid="luecke">
          <polygon points={hexPoints(gap, S * 0.8)} fill="none" stroke="var(--sg-brass)" strokeWidth={0.9} strokeDasharray="1.6 1" />
          <text x={center(gap).x} y={center(gap).y + S * 1.35} textAnchor="middle" fontSize="4" fontWeight="700" fill="var(--sg-messing)" stroke="var(--sg-card)" strokeWidth={1.2} paintOrder="stroke">
            Lücke?
          </text>
        </g>
      )}
    </g>
  );
}
