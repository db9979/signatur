// Eingriffe und Ereignisse eines Zugs aus Stufe 2: Bordgeschütz, Bordhubschrauber, Minen, Störsender, Fischermeldung.
import type { Hex } from "./hex.ts";
import { dist, fmtBearing, bearing, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, d6, p2d6AtLeast, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { allHexes, isWater } from "./map.ts";
import { sensorRange } from "./detection.ts";
import { MARK_LABELS, THREAT_NAMES } from "./threats.ts";
import type { AttackRecord, ContactRecord, Env, GameState, Mark, Message, MineRecord, Orders, Side, Sigs, Threat } from "./types.ts";

/** Ziele für das Bordgeschütz: eigene Sichtungen aus dem letzten Zug (Schnellboot, Fischer). */
export function gunTargets(s: GameState, R: Rules): Mark[] {
  return s.marks.filter(
    (m) =>
      m.threatId &&
      (m.kind === "schnellboot" || m.kind === "fischer") &&
      (m.source === "radar" || m.source === "sicht" || m.source === "heli") &&
      m.turn >= s.turn - 1 &&
      dist(m.pos, s.ship.pos) <= R.gun.range,
  );
}

export function fireGun(rng: Rng, s: GameState, o: Orders, R: Rules): { attack: AttackRecord; messages: Message[] } | null {
  const mark = s.marks.find((m) => m.id === o.gunTarget);
  const t = mark?.threatId ? s.threats.find((x) => x.id === mark.threatId) : undefined;
  if (!mark || !t) return null;
  const turn = s.turn;
  const inRange = t.alive && dist(t.pos, s.ship.pos) <= R.gun.range;
  const hit = inRange && chance(rng, R.gun.hit);
  if (hit) t.alive = false;
  const what = t.type === "fischer" ? "Fischer" : "Schnellboot";
  const line = !inRange
    ? `Bordgeschütz: ${what} nicht mehr in Reichweite – Schuss ins Leere.`
    : hit
      ? t.type === "fischer"
        ? "Bordgeschütz: Warnschuss, Funkmast des Fischers zerstört – er meldet nichts mehr."
        : "Bordgeschütz: Schnellboot getroffen und ausgeschaltet."
      : `Bordgeschütz: daneben (${Math.round(R.gun.hit * 100)} %).`;
  return {
    attack: { turn, by: "spieler", kind: "geschuetz", count: 1, hits: hit ? 1 : 0, lines: [line, `Mündungsfeuer verrät dich: Sicht +${R.gun.sicht}.`] },
    messages: [
      { turn, level: hit ? "info" : "vorsicht", text: line },
      { turn, level: "vorsicht", text: `Mündungsfeuer verrät deinen Ort (Sicht +${R.gun.sicht} in diesem Zug).` },
    ],
  };
}

/** Bordhubschrauber: Aufklärung im Umkreis; alles außer Minen wird als Marke sichtbar. */
export function launchHeli(s: GameState, R: Rules): { marks: Mark[]; messages: Message[] } {
  s.ship.heliUsed = true;
  const turn = s.turn;
  const range = R.equipment.heli.range;
  const seen = s.threats.filter((t) => t.alive && t.type !== "minenfeld" && t.active && dist(t.pos, s.ship.pos) <= range);
  const marks: Mark[] = seen.map((t) => ({
    id: `heli-${t.id}-${turn}`,
    kind: t.type,
    label: MARK_LABELS[t.type].replace("?", ""),
    pos: t.pos,
    source: "heli",
    turn,
    threatId: t.id,
  }));
  const text = seen.length
    ? `Bordhubschrauber: ${seen.map((t) => `${THREAT_NAMES[t.type]} auf ${fmtBearing(bearing(s.ship.pos, t.pos))}, ${dist(s.ship.pos, t.pos)} Hex`).join("; ")}.`
    : `Bordhubschrauber: im Umkreis von ${range} Hex nichts gefunden.`;
  return { marks, messages: [{ turn, level: seen.length ? "vorsicht" : "info", text }] };
}

/** Minen: je Minenfeld höchstens ein Wurf je Zug, wenn der Weg ein vermintes Feld berührt. */
export function rollMines(rng: Rng, s: GameState, path: Hex[], sigs: Sigs, R: Rules): MineRecord[] {
  const out: MineRecord[] = [];
  for (const t of s.threats) {
    if (t.type !== "minenfeld" || !t.alive || !t.hexes) continue;
    const at = path.find((h) => t.hexes?.some((x) => same(x, h)));
    if (!at) continue;
    const sig = sigs.magnetik >= sigs.akustik ? "magnetik" : "akustik";
    const value = sigs[sig];
    const need = R.mines.need - value;
    const roll = d6(rng) + d6(rng);
    out.push({ turn: s.turn, threatId: t.id, at, sig, value, need, prob: p2d6AtLeast(need), roll, hit: roll >= need });
  }
  return out;
}

/** Störsender: Kette −1 bei jeder Seite, die das Schiff mit einem Radarsensor in Reichweite verfolgt. */
export function jamChains(s: GameState, env: Env, R: Rules): string[] {
  const ev: string[] = [];
  for (const side of s.sides) {
    if (side.chain < 1) continue;
    const radar = s.threats.some(
      (t) =>
        t.side === side.id &&
        t.alive &&
        t.active &&
        (R.radarSensors as string[]).includes(t.type) &&
        dist(t.pos, s.ship.pos) <= sensorRange(t.type, env, R),
    );
    if (!radar) continue;
    side.chain = Math.max(0, side.chain + R.equipment.jam.chain);
    if (side.chain < 3) side.report = null;
    if (side.chain < 4) side.assigned = null;
    ev.push(`Störsender: Radarspur gestört, Kette fällt auf ${side.chain}.`);
  }
  return ev;
}

/** Fischer melden immer – mit 30 % an einen falschen Ort (±2 Hex). */
export function fisherReport(rng: Rng, s: GameState, c: ContactRecord, R: Rules): void {
  if (c.type !== "fischer" || !c.hit) return;
  if (!chance(rng, R.fisher.falseReport)) {
    c.reported = s.ship.pos;
    return;
  }
  const cands = allHexes(s.map).filter((h) => isWater(s.map, h) && dist(h, s.ship.pos) >= 1 && dist(h, s.ship.pos) <= R.fisher.falseRadius);
  c.reported = cands.length ? pick(rng, cands) : s.ship.pos;
  c.falseReport = !same(c.reported, s.ship.pos);
}

/** Was die Seiten nach dem Zug zu wissen glauben (Nachbesprechung aus Gegnersicht). */
export function sideViews(sides: Side[]): Record<string, { chain: number; track: Hex | null; report: { pos: Hex; turn: number } | null }> {
  return Object.fromEntries(sides.map((x) => [x.id, { chain: x.chain, track: x.track, report: x.report }]));
}

export function threatSnapshot(threats: Threat[]): { pos: Record<string, Hex>; alive: Record<string, boolean> } {
  return {
    pos: Object.fromEntries(threats.map((t) => [t.id, t.pos])),
    alive: Object.fromEntries(threats.map((t) => [t.id, t.alive])),
  };
}
