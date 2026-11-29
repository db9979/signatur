// Angriff des letzten Zugs als kurze Animation: Flugkörperanflug aus der Peilung, Abwehr (Flugabwehr-FK,
// Täuschkörper, Nahbereich), Treffer; Torpedo mit Laufbahn; Mine als Wassersäule. Ohne Bewegung: nichts (die
// Rückmeldung nennt alles in Worten). Bewegte Objekte mit hellem Rand und Mindestgröße auf dem Bildschirm, damit sie
// bei Nacht und auf dunkler offener See zu sehen sind (karte/massstab.ts).
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Cue } from "../../audio/klang.ts";
import type { AttackAnim } from "../../lage/angriff.ts";
import { HEX_W, along } from "../mapGeom.ts";
import type { Pt } from "./Schiff.tsx";
import { HALO, atLeastPx, useMapScale } from "./massstab.ts";

const FLY = 2200;
const GAP = 140;

type Fate = "fla" | "tk" | "ciws" | "treffer" | "vorbei";

function fates(a: AttackAnim): Fate[] {
  const out: Fate[] = [];
  if (a.wrongPlace) return Array.from({ length: a.count }, () => "vorbei" as Fate);
  for (let i = 0; i < a.flaKilled; i++) out.push("fla");
  for (let i = 0; i < a.decoyFooled; i++) out.push("tk");
  for (let i = 0; i < a.ciwsKilled; i++) out.push("ciws");
  while (out.length < a.count) out.push("treffer");
  return out.slice(0, a.count);
}

const STOP: Record<Fate, number> = { fla: 0.5, tk: 1, ciws: 0.86, treffer: 1, vorbei: 1 };

export function attackDuration(list: AttackAnim[]): number {
  return list.reduce((m, a) => Math.max(m, a.kind === "flugkoerper" ? FLY + a.count * GAP + 700 : a.kind === "torpedo" ? 2600 : 1200), 0);
}

function lerp(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function Missiles({ a, ship, t }: { a: AttackAnim; ship: Pt; t: number }) {
  const b = a.bearing ?? 0;
  const list = fates(a);
  const chaff = [along(ship, b + 50, 9), along(ship, b - 55, 10)];
  const k = useMapScale();
  const head = atLeastPx(2.5, 6.5, k); // Flugkörper: mindestens 13 px Durchmesser
  const trail = atLeastPx(1.4, 2.5, k);
  const els: ReactNode[] = [];
  list.forEach((fate, i) => {
    const from = along(ship, b + (i - (list.length - 1) / 2) * 7, HEX_W * 9);
    const target = fate === "vorbei" ? along(ship, b + 25, -HEX_W * 3) : ship;
    const p = (t - i * GAP) / FLY;
    if (p <= 0) return;
    const stop = STOP[fate];
    let pos = lerp(from, target, Math.min(p, stop));
    if (fate === "tk" && p > 0.62) {
      const turn = Math.min(1, (p - 0.62) / 0.38);
      pos = lerp(lerp(from, target, 0.62), chaff[i % 2] as Pt, turn);
    }
    const dead = p >= stop && fate !== "tk" && fate !== "vorbei";
    if (!dead || p < stop + 0.12) {
      const tail = lerp(from, target, Math.max(0, Math.min(p, stop) - 0.05));
      els.push(
        <g key={`m${i}`} opacity={p > stop ? Math.max(0, 1 - (p - stop) / 0.12) : 1}>
          <line x1={tail.x} y1={tail.y} x2={pos.x} y2={pos.y} stroke={HALO} strokeWidth={trail * 2.2} strokeLinecap="round" opacity={0.55} />
          <line x1={tail.x} y1={tail.y} x2={pos.x} y2={pos.y} stroke="var(--sg-anflug)" strokeWidth={trail} strokeLinecap="round" opacity={0.9} />
          <circle cx={pos.x} cy={pos.y} r={head * 1.55} fill={HALO} opacity={0.3} />
          <circle cx={pos.x} cy={pos.y} r={head} fill="var(--sg-anflug)" stroke={HALO} strokeWidth={head * 0.42} data-testid="flugkoerper" />
        </g>,
      );
    }
    if (fate === "fla" && p > 0.3) {
      const q = Math.min(1, (p - 0.3) / 0.2);
      const meet = lerp(from, target, stop);
      const tip = lerp(ship, meet, q);
      els.push(<line key={`f${i}`} x1={ship.x} y1={ship.y} x2={tip.x} y2={tip.y} stroke="#7fd0ff" strokeWidth={0.9} opacity={q < 1 ? 0.9 : Math.max(0, 1 - (p - stop) * 6)} />);
    }
    if (fate === "ciws" && p > 0.74 && p < stop + 0.05) {
      const meet = lerp(from, target, stop);
      els.push(<line key={`c${i}`} x1={ship.x} y1={ship.y} x2={meet.x} y2={meet.y} stroke="#f2c14e" strokeWidth={0.7} strokeDasharray="0.6 1.2" />);
    }
    if (dead && p < stop + 0.25) {
      const at = fate === "treffer" ? ship : lerp(from, target, stop);
      const q = (p - stop) / 0.25;
      els.push(<circle key={`x${i}`} cx={at.x} cy={at.y} r={1 + q * (fate === "treffer" ? 9 : 5)} fill={fate === "treffer" ? "#f0662a" : "#ffd36a"} opacity={1 - q} />);
    }
  });
  if (a.decoys) {
    const p = (t - 0.5 * FLY) / FLY;
    if (p > 0)
      chaff.forEach((c, i) => {
        const q = Math.min(1, p / 0.6);
        els.push(<circle key={`tk${i}`} cx={c.x} cy={c.y} r={1 + q * 5} fill="var(--sg-haze)" stroke="var(--sg-ink2)" strokeWidth={0.2} opacity={Math.max(0, 0.8 - p * 0.6)} />);
      });
  }
  return <>{els}</>;
}

function Torpedo({ a, ship, t }: { a: AttackAnim; ship: Pt; t: number }) {
  const from = along(ship, a.bearing ?? 180, HEX_W * 3.5);
  const miss = a.hits === 0;
  const target = miss ? along(along(ship, (a.bearing ?? 180) + 90, 5), (a.bearing ?? 180) + 180, HEX_W * 1.5) : ship;
  const p = Math.min(1, t / 2000);
  const pos = lerp(from, target, p);
  const k = useMapScale();
  const head = atLeastPx(2, 5.5, k); // Torpedo: mindestens 11 px Durchmesser
  const track = atLeastPx(0.9, 1.8, k);
  return (
    <g>
      <line x1={from.x} y1={from.y} x2={pos.x} y2={pos.y} stroke={HALO} strokeWidth={track} strokeDasharray={`${track * 1.4} ${track}`} opacity={0.9} />
      <circle cx={pos.x} cy={pos.y} r={head * 1.55} fill={HALO} opacity={0.3} />
      <circle cx={pos.x} cy={pos.y} r={head} fill="var(--sg-siegel)" stroke={HALO} strokeWidth={head * 0.42} data-testid="torpedo" />
      {!miss && t > 2000 && <circle cx={ship.x} cy={ship.y} r={2 + ((t - 2000) / 600) * 9} fill="#f0662a" opacity={Math.max(0, 1 - (t - 2000) / 600)} />}
    </g>
  );
}

export function AttackLayer(p: { attacks: AttackAnim[]; ship: Pt; escort?: Pt | null; runKey: string; onCue: (c: Cue) => void; onDone: () => void }) {
  const [t, setT] = useState(0);
  const fired = useRef(new Set<string>());
  const cb = useRef(p);
  cb.current = p;
  useEffect(() => {
    fired.current = new Set();
    const total = attackDuration(p.attacks);
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const el = now - t0;
      setT(el);
      const once = (id: string, at: number, c: Cue) => {
        if (el >= at && !fired.current.has(id)) {
          fired.current.add(id);
          cb.current.onCue(c);
        }
      };
      for (const [i, a] of cb.current.attacks.entries()) {
        if (a.kind === "flugkoerper") {
          once(`${i}a`, 0, "alarm");
          if (a.flaFired) once(`${i}f`, 0.32 * FLY, "abwehr");
          if (a.decoys) once(`${i}t`, 0.5 * FLY, "abwehr");
          if (a.ciwsKilled) once(`${i}c`, 0.76 * FLY, "abwehr");
          if (a.hits) once(`${i}h`, FLY, "treffer");
        } else if (a.kind === "torpedo") {
          once(`${i}a`, 0, "alarm");
          if (a.hits) once(`${i}h`, 2000, "treffer");
        } else once(`${i}h`, 100, "treffer");
      }
      if (el < total) raf = requestAnimationFrame(step);
      else cb.current.onDone();
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.runKey]);
  return (
    <g pointerEvents="none" data-testid="angriff">
      {p.attacks.map((a, i) =>
        a.kind === "flugkoerper" ? (
          <Missiles key={i} a={a} ship={a.target === "versorger" && p.escort ? p.escort : p.ship} t={t} />
        ) : a.kind === "torpedo" ? (
          <Torpedo key={i} a={a} ship={a.target === "versorger" && p.escort ? p.escort : p.ship} t={t} />
        ) : (
          <circle key={i} cx={p.ship.x} cy={p.ship.y} r={2 + Math.min(1, t / 900) * 10} fill="var(--sg-foam)" opacity={Math.max(0, 1 - t / 1000)} />
        ),
      )}
    </g>
  );
}
