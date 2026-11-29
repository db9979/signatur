// Wahre Lage auf der Karte (nur Nachbesprechung): Endstand aller Bedrohungen mit Kontaktlinien, oder ein einzelner Zug
// aus Gegnersicht – Orte der Bedrohungen in diesem Zug, Würfe (Treffer rot, Fehlwürfe grau), Meldungen (falsche orange)
// und wo jede Seite das Schiff vermutete. Im Zug aus Gegnersicht zusätzlich die Angriffe auf das Schiff (Anflugweg vom
// Schützen, Einschlag; beim Springen auf den Zug einmal abgespielt) und der Ort einer Lehre.
import type { GameState, Hex, Threat, TurnView } from "../core.ts";
import { type Activity, truthActivity } from "../lage/aktivitaet.ts";
import { S, center, hexPoints } from "./mapGeom.ts";
import { Spielmarke } from "./karte/Spielmarke.tsx";
import { silKey } from "./karte/Silhouetten.tsx";

function ThreatBox({ t, pos, alive, activity, still, tap }: { t: Threat; pos: Hex; alive: boolean; activity: Activity | null; still: boolean; tap?: boolean }) {
  const c = center(pos);
  return (
    <g
      data-testid="wahre-bedrohung"
      data-variant={t.variant}
      data-unit={tap ? (t.variant ?? t.type) : undefined}
      pointerEvents={tap ? "visiblePainted" : undefined}
      style={tap ? { cursor: "pointer" } : undefined}
      transform={`translate(${c.x} ${c.y})`}
      opacity={alive ? 1 : 0.5}
    >
      <Spielmarke k={silKey(t.type, t.variant)} look={alive ? "wahr" : "tot"} activity={activity} still={still} />
    </g>
  );
}

function MineHexes({ state: s }: { state: GameState }) {
  return (
    <>
      {s.threats
        .filter((t) => t.type === "minenfeld")
        .flatMap((t) => (t.hexes ?? []).map((h) => ({ id: `${t.id}-${h.c},${h.r}`, h })))
        .map(({ id, h }) => (
          <polygon key={id} points={hexPoints(h, S * 0.9)} fill="none" stroke="var(--sg-siegel)" strokeWidth={0.6} strokeDasharray="1.2 0.8" />
        ))}
    </>
  );
}

export function TruthLayer({ state: s, still = false, tap }: { state: GameState; still?: boolean; tap?: boolean }) {
  const act = truthActivity(s);
  const lines = s.log.flatMap((t) =>
    t.contacts
      .filter((c) => c.hit)
      .map((c) => {
        const at = t.threatPos[c.threatId] ?? s.threats.find((x) => x.id === c.threatId)?.pos;
        return at ? { a: center(at), b: center(t.to), id: `${t.turn}-${c.threatId}` } : null;
      })
      .filter((x) => x !== null),
  );
  return (
    <g pointerEvents="none">
      <MineHexes state={s} />
      {lines.map((l) => (
        <line key={l.id} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} stroke="var(--sg-siegel)" strokeWidth={0.5} opacity={0.5} />
      ))}
      {s.log.map((t) => {
        const c = center(t.to);
        const hit = t.contacts.some((x) => x.hit);
        return (
          <g key={`z${t.turn}`}>
            <circle cx={c.x + 4} cy={c.y - 4} r={2.6} fill={hit ? "var(--sg-siegel)" : "var(--sg-moos)"} />
            <text x={c.x + 4} y={c.y - 3} textAnchor="middle" fontSize="3.2" fontWeight="700" fill="#fff">
              {t.turn}
            </text>
          </g>
        );
      })}
      {s.threats.map((t) => (
        <ThreatBox key={t.id} t={t} pos={t.pos} alive={t.alive} activity={act.get(t.id) ?? null} still={still} tap={tap} />
      ))}
    </g>
  );
}

/** Zug aus Gegnersicht mit Zusätzen der Nachbesprechung (über das replay-Objekt der Karte hereingereicht):
 *  mark = Ort einer Lehre, play = Kennung des Abspielens (neue Kennung spielt den Angriff erneut ab). */
export type ReplayView = TurnView & { mark?: Hex; play?: string };

const ATTACK_CSS = `
@keyframes sg-anflug { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes sg-einschlag { 0%, 55% { opacity: 0; transform: scale(0.2); } 70% { opacity: 1; transform: scale(1.25); } 100% { opacity: 0.85; transform: scale(1); } }
.sg-anflug { stroke-dasharray: 1; animation: sg-anflug 1.3s ease-in both; }
.sg-einschlag { transform-box: fill-box; transform-origin: center; animation: sg-einschlag 2s ease-out both; }
`;

/** Angriffe auf das eigene Schiff in diesem Zug: Weg vom Schützen zum Schiff, Einschlag bei Treffern, Mine als Ring. */
function AttackTrails({ v, still }: { v: ReplayView; still: boolean }) {
  const ship = center(v.to);
  const list = v.attacks.filter((a) => a.by !== "spieler" && (a.target ?? "schiff") === "schiff");
  if (!list.length) return null;
  const anim = !still;
  return (
    <g data-testid="replay-angriff">
      {anim && <style>{ATTACK_CSS}</style>}
      {list.map((a, i) => {
        const from = a.kind === "mine" ? null : v.threatPos[a.by];
        const hit = a.hits > 0;
        const p = from ? center(from) : null;
        return (
          <g key={i} data-treffer={hit ? "1" : "0"}>
            {p && (
              <line
                x1={p.x}
                y1={p.y}
                x2={ship.x}
                y2={ship.y}
                pathLength={1}
                className={anim ? "sg-anflug" : undefined}
                stroke="var(--sg-anflug)"
                strokeWidth={1.3}
                strokeLinecap="round"
                strokeDasharray={anim ? undefined : "2 1.2"}
              />
            )}
            {(hit || a.kind === "mine") && (
              <g className={anim ? "sg-einschlag" : undefined}>
                <circle cx={ship.x} cy={ship.y} r={hit ? 6.5 : 4.5} fill={hit ? "#f0662a" : "none"} fillOpacity={0.45} stroke="var(--sg-anflug)" strokeWidth={1.1} />
                {hit && <path d={`M${ship.x - 3.6},${ship.y} L${ship.x + 3.6},${ship.y} M${ship.x},${ship.y - 3.6} L${ship.x},${ship.y + 3.6}`} stroke="#fff" strokeWidth={0.9} />}
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

export function ReplayLayer({ state: s, view, still = false, tap }: { state: GameState; view: TurnView; still?: boolean; tap?: boolean }) {
  const v = view as ReplayView;
  const act = truthActivity(s, v);
  const shipC = center(v.to);
  const mark = v.mark ? center(v.mark) : null;
  return (
    <g pointerEvents="none" data-testid="gegnersicht-karte">
      <MineHexes state={s} />
      {mark && (
        <g data-testid="lehre-ort">
          <polygon points={hexPoints(v.mark as Hex, S * 0.95)} fill="var(--sg-hl)" stroke="var(--sg-brass)" strokeWidth={1.1} strokeDasharray="2 1" />
        </g>
      )}
      {v.contacts.map((c, i) => {
        const at = v.threatPos[c.threatId];
        if (!at) return null;
        const a = center(at);
        return (
          <line
            key={`k${i}`}
            x1={a.x}
            y1={a.y}
            x2={shipC.x}
            y2={shipC.y}
            stroke={c.hit ? "var(--sg-siegel)" : "var(--sg-ink2)"}
            strokeWidth={c.hit ? 0.9 : 0.5}
            strokeDasharray={c.hit ? undefined : "1.4 1.2"}
            opacity={c.hit ? 0.9 : 0.6}
          />
        );
      })}
      {v.reports.map((r, i) => {
        const at = v.threatPos[r.threatId];
        const p = center(r.pos);
        return (
          <g key={`m${i}`}>
            {at && r.falseReport && (
              <line x1={center(at).x} y1={center(at).y} x2={p.x} y2={p.y} stroke="var(--sg-warn)" strokeWidth={0.7} strokeDasharray="1 1" />
            )}
            {r.falseReport && (
              <g data-testid="fehlmeldung">
                <circle cx={p.x} cy={p.y} r={3.4} fill="none" stroke="var(--sg-warn)" strokeWidth={0.9} />
                <text x={p.x} y={p.y + 1.6} textAnchor="middle" fontSize="4.4" fontWeight="700" fill="var(--sg-warn)">
                  ?
                </text>
              </g>
            )}
          </g>
        );
      })}
      {v.sides.map((side) => {
        const where = side.view?.report?.pos ?? side.view?.track;
        if (!where || side.chain === 0) return null;
        const c = center(where);
        return (
          <g key={side.sideId} data-testid="gegner-vermutung">
            <path d={`M${c.x - 3},${c.y - 3} L${c.x + 3},${c.y + 3} M${c.x + 3},${c.y - 3} L${c.x - 3},${c.y + 3}`} stroke="var(--sg-siegel)" strokeWidth={1.1} />
          </g>
        );
      })}
      {s.threats.map((t) => (
        <ThreatBox key={t.id} t={t} pos={v.threatPos[t.id] ?? t.pos} alive={v.alive[t.id] ?? t.alive} activity={act.get(t.id) ?? null} still={still} tap={tap} />
      ))}
      <AttackTrails key={v.play ?? v.turn} v={v} still={still} />
    </g>
  );
}
