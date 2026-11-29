// Was der Spieler erfährt: ESM-Peilungen, abgefangene Meldungen, eigene Sensoren – nie die wahre Lage.
// Dazu die Lehrmodus-Vorschau, die nur gegen vermutete Orte (Marken) rechnet.
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, int } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { hasLos } from "./map.ts";
import type { ChainResult } from "./chain.ts";
import { detectionChance, evalSignature } from "./detection.ts";
import type { BearingLine, ContactRecord, GameState, Mark, Message, Orders, Threat } from "./types.ts";
import { THREAT_NAMES } from "./threats.ts";

export interface Intel {
  bearings: BearingLine[];
  messages: Message[];
  marks: Mark[];
}

function noisy(rng: Rng, deg: number, R: Rules): number {
  return (deg + int(rng, -R.esm.noiseDeg, R.esm.noiseDeg) + 360) % 360;
}

/** Nach der gegnerischen Runde: was ESM, eigenes Radar und Ausguck melden. */
export function gatherIntel(
  rng: Rng,
  s: GameState,
  contacts: ContactRecord[],
  chainResults: Record<string, ChainResult>,
  R: Rules,
): Intel {
  const out: Intel = { bearings: [], messages: [], marks: [] };
  const pos = s.ship.pos;
  const turn = s.turn;
  const add = (t: Threat, label: string, level: Message["level"], text: (b: string) => string) => {
    const b = noisy(rng, bearing(pos, t.pos), R);
    out.bearings.push({ turn, from: pos, bearing: b, label });
    out.messages.push({ turn, level, text: text(fmtBearing(b)) });
  };
  for (const t of s.threats) {
    if (!t.alive) continue;
    const side = s.sides.find((x) => x.id === t.side);
    const d = dist(pos, t.pos);
    if (t.type === "kuestenradar" && d <= R.sensors.kuestenradar.range + R.esm.rangeBonus && hasLos(s.map, t.pos, pos)) {
      const tracking = !!side && side.chain >= 2 && contacts.some((c) => c.threatId === t.id && c.hit);
      if (tracking) add(t, "Radar", "gefahr", (b) => `GEFAHR: Radar auf ${b} schaltet auf Verfolgung.`);
      else add(t, "Radar", "info", (b) => `ESM: Radar auf ${b} tastet.`);
    }
    if (t.type === "aufklaerer" && t.active && d <= R.sensors.aufklaerer.range + R.esm.rangeBonus) {
      add(t, "Flugzeug", "vorsicht", (b) => `ESM: Flugzeugradar auf ${b}.`);
    }
    if (t.type === "batterie" && side && side.assigned === t.id && side.chain === 4) {
      add(t, "Feuerleitung", "gefahr", (b) => `GEFAHR: Feuerleitradar auf ${b} – Feuerlösung!`);
    }
  }
  for (const [sideId, res] of Object.entries(chainResults)) {
    if (sideId === "kueste" && res.from < 3 && res.to === 3 && chance(rng, R.chain.interceptChance)) {
      out.messages.push({ turn, level: "vorsicht", text: "VORSICHT: Funkspruch abgefangen – jemand meldet ein Schiff in deinem Seegebiet." });
    }
  }
  // Eigene Sensoren: Radar (nach Abstrahlung) und Ausguck sehen den Aufklärer.
  const lastOrders = s.log[s.log.length - 1]?.orders;
  const ownRadar = lastOrders ? R.emission[lastOrders.emission].ownRadar : 0;
  const sight = R.ownSight + (s.night ? R.night.ownSight : 0);
  for (const t of s.threats) {
    if (t.type !== "aufklaerer" || !t.active || !t.alive) continue;
    const d = dist(pos, t.pos);
    if (d <= Math.max(ownRadar, sight)) {
      out.marks.push({ id: `sicht-${t.id}-${turn}`, kind: "aufklaerer", label: "Flieger", pos: t.pos, source: d <= ownRadar ? "radar" : "sicht", turn });
      out.messages.push({ turn, level: "vorsicht", text: `${d <= ownRadar ? "Eigenes Radar" : "Ausguck"}: Flugzeug in ${d} Hex.` });
    }
  }
  return out;
}

export interface Forecast {
  markId: string;
  label: string;
  prob: number;
  shadowed: boolean;
}

/** Lehrmodus: wie wahrscheinlich ein Sensor am vermuteten Ort das Schiff am Zielfeld fände. */
export function forecast(s: GameState, o: Orders, threshold: number, R: Rules): Forecast[] {
  const at: Hex = o.path.length ? (o.path[o.path.length - 1] as Hex) : s.ship.pos;
  const heading = o.path.length ? bearing(s.ship.pos, at) : s.ship.heading;
  const out: Forecast[] = [];
  for (const m of s.marks) {
    if (m.kind === "batterie" || (m.source !== "lagebrief" && m.turn !== s.turn - 1)) continue;
    const sensor = R.sensors[m.kind];
    const fake: Threat = { id: m.id, type: m.kind, side: "", pos: m.pos, alive: true, ammo: 0, active: true, dir: 1, row: m.pos.r };
    const d = dist(m.pos, at);
    const shadowed = sensor.los && !hasLos(s.map, m.pos, at);
    const ev = evalSignature(s.ship, o, s.night, heading, at, fake, R);
    const prob = !ev || d > sensor.range || shadowed ? 0 : detectionChance(ev.value, d, threshold);
    out.push({ markId: m.id, label: `${THREAT_NAMES[m.kind]} (${m.label})`, prob, shadowed });
  }
  return out;
}
