// Eigene Waffen auf der Karte (REGELN 21): gelegte Minen als kleine Raute (Spielerwissen) und – dezent – der eigene
// Schuss des letzten Zugs: Flugkörper oder Leichttorpedo vom Ausgangsfeld zum Ziel, Aufblitzen bei Treffer. Bei
// reduzierter Bewegung keine Animation (die Rückmeldung nennt alles in Worten).
import { useEffect, useState } from "react";
import type { GameState, WaffenArt } from "../../core.ts";
import { eigeneSchuesse, type Schuss } from "../../lage/angriff.ts";
import { center } from "../mapGeom.ts";

const DAUER = 1100;
const FARBE: Record<WaffenArt, string> = { fla: "#7fd0ff", seeziel: "var(--sg-anflug)", ujagd: "var(--sg-foam)", mine: "var(--sg-foam)" };

function Animation({ list, runKey }: { list: Schuss[]; runKey: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const el = now - t0;
      setT(el);
      if (el < DAUER + 500) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [runKey]);
  if (t >= DAUER + 500) return null;
  return (
    <g pointerEvents="none" data-testid="eigener-schuss">
      {list.map((x, i) => {
        const a = center(x.from);
        const b = center(x.to);
        if (x.art === "mine") {
          const q = Math.min(1, t / DAUER);
          return <circle key={i} cx={a.x} cy={a.y} r={2 + q * 5} fill="none" stroke={FARBE.mine} strokeWidth={0.6} opacity={1 - q} />;
        }
        const p = Math.min(1, t / DAUER);
        const pos = { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
        const q = Math.max(0, (t - DAUER) / 500);
        return (
          <g key={i}>
            <line x1={a.x} y1={a.y} x2={pos.x} y2={pos.y} stroke={FARBE[x.art]} strokeWidth={0.8} strokeDasharray={x.art === "ujagd" ? "1 0.8" : undefined} opacity={0.8 * (1 - q)} />
            {p < 1 && <circle cx={pos.x} cy={pos.y} r={1.4} fill={FARBE[x.art]} stroke="#fff" strokeWidth={0.3} />}
            {p >= 1 && <circle cx={b.x} cy={b.y} r={1.5 + q * (x.ok ? 7 : 3)} fill={x.ok ? "#f0662a" : "var(--sg-haze)"} opacity={1 - q} />}
          </g>
        );
      })}
    </g>
  );
}

export function EigeneWaffenLayer(p: { state: GameState; live: boolean; still: boolean; runKey: string }) {
  const minen = (p.state.eigeneMinen ?? []).filter((m) => m.scharf);
  const shots = p.live && !p.still ? eigeneSchuesse(p.state) : [];
  if (!minen.length && !shots.length) return null;
  return (
    <>
      {minen.map((m) => {
        const c = center(m.pos);
        return (
          <g key={m.id} pointerEvents="none" data-testid="eigene-mine">
            <title>Eigene Mine</title>
            <rect x={c.x - 2} y={c.y - 2} width={4} height={4} transform={`rotate(45 ${c.x} ${c.y})`} fill="var(--sg-moos)" stroke="#fff" strokeWidth={0.5} opacity={0.9} />
          </g>
        );
      })}
      {shots.length > 0 && <Animation list={shots} runKey={p.runKey} />}
    </>
  );
}
