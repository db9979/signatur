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
import type { BearingLine, ContactRecord, GameState, Mark, Message, Orders, PlayerEventKind, Threat } from "./types.ts";
import { THREAT_NAMES } from "./threats.ts";
import { envOf, radarRangeBonus } from "./env.ts";
import { hasEquip } from "./equipment.ts";
import { sensorRange } from "./detection.ts";
import { isSurfaceShip, markLabel, threatName } from "./units.ts";

/** Beschriftungen der ESM-Peilungen (BearingLine.label, Message.event.quelle). Die App vergleicht nur mit diesen
 *  Konstanten, nie mit eigenen Textkopien – so bleibt die Anzeige frei änderbar (docs/GLOSSAR.md). */
export const PEIL_QUELLE = {
  radar: "Radar",
  seefernaufklaerer: "Seefernaufklärer",
  hubschrauber: "Hubschrauber",
  schnellboot: "Schnellboot",
  feuerleitung: "Feuerleitung",
} as const;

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
  // 0.6.0: ESM ohne Kontakt dieses Senders in diesem Zug ist „tastet“ (nicht „peilung“)
  const heardMe = (t: Threat) => contacts.some((c) => c.threatId === t.id && c.hit);
  const add = (t: Threat, label: string, level: Message["level"], text: (b: string) => string, art0: PlayerEventKind = "peilung") => {
    const art: PlayerEventKind = art0 === "peilung" && !heardMe(t) ? "tastet" : art0;
    const b = noisy(rng, bearing(pos, t.pos), R);
    out.bearings.push({ turn, from: pos, bearing: b, label });
    out.messages.push({ turn, level, text: text(fmtBearing(b)), event: { art, zug: turn, quelle: label, peilung: b } });
  };
  const env = envOf(s);
  const sub = s.ship.cls === "uboot";
  const depth = s.ship.depth;
  const mast = !sub || depth !== "tief"; // ESM und Sehrohr brauchen einen Mast über Wasser
  for (const t of s.threats) {
    if (!t.alive || t.sensorsOff) continue;
    const side = s.sides.find((x) => x.id === t.side);
    const d = dist(pos, t.pos);
    const esmRange = sensorRange(t.type, env, R) + R.esm.rangeBonus;
    if (!mast) continue;
    if ((t.variant === "zerstoerer" || t.variant === "ujagdfregatte") && d <= esmRange + 1 && hasLos(s.map, t.pos, pos)) {
      add(t, threatName(t), "vorsicht", (b) => `ESM: Radar eines Kriegsschiffs (${threatName(t)}) auf ${b}.`);
    }
    if (t.variant === "ujagdheli" && t.active && d <= esmRange) add(t, PEIL_QUELLE.hubschrauber, "vorsicht", (b) => `ESM: Hubschrauberradar auf ${b}.`);
    if (t.variant) continue;
    if (t.type === "kuestenradar" && d <= esmRange && hasLos(s.map, t.pos, pos)) {
      const tracking = !!side && side.chain >= 2 && contacts.some((c) => c.threatId === t.id && c.hit);
      if (tracking) add(t, PEIL_QUELLE.radar, "gefahr", (b) => `GEFAHR: Radar auf ${b} schaltet auf Verfolgung.`, "verfolgung");
      else add(t, PEIL_QUELLE.radar, "info", (b) => `ESM: Radar auf ${b} tastet.`);
    }
    if (t.type === "aufklaerer" && t.active && d <= esmRange) {
      add(t, PEIL_QUELLE.seefernaufklaerer, "vorsicht", (b) => `ESM: Radar eines Seefernaufklärers auf ${b}.`);
    }
    if (t.type === "schnellboot" && d <= esmRange && hasLos(s.map, t.pos, pos)) {
      add(t, PEIL_QUELLE.schnellboot, "vorsicht", (b) => `ESM: Navigationsradar eines Schnellboots auf ${b}.`);
    }
    if ((t.type === "batterie" || t.type === "schnellboot") && side && side.assigned === t.id && side.chain === 4) {
      add(t, PEIL_QUELLE.feuerleitung, "gefahr", (b) => `GEFAHR: Feuerleitradar auf ${b} – Feuerlösung!`, "feuerleitung");
    }
  }
  for (const [sideId, res] of Object.entries(chainResults)) {
    if (sideId === "kueste" && res.from < 3 && res.to === 3 && chance(rng, R.chain.interceptChance)) {
      out.messages.push({ turn, level: "vorsicht", text: "VORSICHT: Funkspruch abgefangen – jemand meldet ein Schiff in deinem Seegebiet.", event: { art: "funkspruch", zug: turn } });
    }
  }
  // Eigene Sensoren: Radar (nach Abstrahlung, Überreichweite) und Ausguck sehen Seefernaufklärer, Schnellboot und Fischer.
  const lastOrders = s.log[s.log.length - 1]?.orders;
  const ownRadarBase = lastOrders && s.ship.ausfall?.art !== "radar" ? R.emission[lastOrders.emission].ownRadar : 0;
  const surfaced = !sub || depth === "aufgetaucht";
  const ownRadar = ownRadarBase > 0 && surfaced ? ownRadarBase + radarRangeBonus(env, R) : 0;
  const rain = s.cover?.fronts.some((f) => dist(f.center, pos) <= f.radius) ? R.open.rain.ownSight : 0;
  const baseSight = !sub || depth === "aufgetaucht" ? R.ownSight : depth === "sehrohr" ? R.sub.periscope : -9;
  const sight = baseSight + (s.night ? R.night.ownSight : 0) + (s.weather === "dunst" ? -1 : 0) + rain;
  const NAMES: Partial<Record<Threat["type"], string>> = { aufklaerer: "Seefernaufklärer", schnellboot: "Schnellboot", fischer: "Fischerboot" };
  const LABELS: Partial<Record<Threat["type"], string>> = { aufklaerer: "Seefernaufklärer", schnellboot: "Schnellboot", fischer: "Fischer" };
  for (const t of s.threats) {
    const name = t.variant ? threatName(t) : NAMES[t.type];
    if (!name || !t.active || !t.alive || t.variant === "satellit") continue;
    const d = dist(pos, t.pos);
    const surface = t.type !== "aufklaerer";
    const byRadar = ownRadar > 0 && d <= ownRadar && (!surface || hasLos(s.map, pos, t.pos)); // 0.6.0: still = kein eigenes Radar, auch nicht auf demselben Feld
    const bySight = d <= sight && (!surface || hasLos(s.map, pos, t.pos));
    if (!byRadar && !bySight) continue;
    out.marks.push({
      id: `sicht-${t.id}-${turn}`,
      kind: t.type,
      label: t.variant ? markLabel(t).replace("?", "") : (LABELS[t.type] ?? name),
      pos: t.pos,
      source: byRadar ? "radar" : "sicht",
      turn,
      threatId: t.id,
      ...(t.variant ? { variant: t.variant } : {}),
    });
    out.messages.push({
      turn,
      level: "vorsicht",
      event: { art: "sichtung", zug: turn, quelle: name, peilung: bearing(pos, t.pos), hex: t.pos, entfernung: d },
      text: `${byRadar ? "Eigenes Radar" : sub && depth === "sehrohr" ? "Sehrohr" : "Ausguck"}: ${name} auf ${fmtBearing(bearing(pos, t.pos))}, ${d} Hex.${surface && d <= R.gun.range && !sub ? " In Reichweite des Bordgeschützes." : ""}`,
    });
  }
  if (sub) subSonar(s, lastOrders?.speed === "aeusserste", out, R);
  // Minenmeidesonar: Minen in Nachbarfeldern bei Schleich- oder Marschfahrt
  if (hasEquip(s.ship, "minensonar") && lastOrders && lastOrders.speed !== "aeusserste") {
    for (const t of s.threats) {
      if (t.type !== "minenfeld") continue;
      for (const h of t.hexes ?? []) {
        if (dist(h, pos) > 1 || s.marks.some((m) => m.source === "mine" && m.pos.c === h.c && m.pos.r === h.r)) continue;
        out.marks.push({ id: `minensonar-${h.c}-${h.r}`, kind: "minenfeld", label: "Minen!", pos: h, source: "mine", turn });
        out.messages.push({ turn, level: "gefahr", text: `Minenmeidesonar: Mine in Peilung ${fmtBearing(bearing(pos, h))}, 1 Hex.`, event: { art: "mine", zug: turn, quelle: "Minenmeidesonar", hex: h } });
      }
    }
  }
  // Schleppsonar: hört U-Boote bei Schleichfahrt.
  if (lastOrders?.speed === "schleich" && hasEquip(s.ship, "schleppsonar")) {
    for (const t of s.threats) {
      if (t.type !== "uboot" || !t.alive) continue;
      const d = dist(pos, t.pos);
      if (d > R.equipment.towedSonar.range) continue;
      out.marks.push({ id: `sonar-${t.id}-${turn}`, kind: "uboot", label: "U-Boot", pos: t.pos, source: "sonar", turn, threatId: t.id });
      out.messages.push({ turn, level: "gefahr", text: `Schleppsonar: U-Boot auf ${fmtBearing(bearing(pos, t.pos))}, ${d} Hex.`, event: { art: "sonar", zug: turn, quelle: "U-Boot", peilung: bearing(pos, t.pos), hex: t.pos, entfernung: d } });
    }
  }
  return out;
}

/** Sonar des eigenen U-Boots: hört Überwasserschiffe, aktives Sonar weit; bei Äußerster Fahrt taub. */
function subSonar(s: GameState, deaf: boolean, out: Intel, R: Rules): void {
  const pos = s.ship.pos;
  const turn = s.turn;
  const range = (s.ship.depth === "aufgetaucht" ? R.sub.sonar.surfaced : R.sub.sonar.range) + (hasEquip(s.ship, "ubAntenne") ? R.sub.sonar.antenne : 0);
  for (const t of s.threats) {
    if (!t.alive) continue;
    const d = dist(pos, t.pos);
    if (t.activeSonar && d <= R.activeSonar.heardAt) {
      out.bearings.push({ turn, from: pos, bearing: bearing(pos, t.pos), label: "Aktivsonar" });
      out.marks.push({ id: `aktivsonar-${t.id}-${turn}`, kind: t.type, label: markLabel(t).replace("?", ""), pos: t.pos, source: "sonar", turn, threatId: t.id, ...(t.variant ? { variant: t.variant } : {}) });
      out.messages.push({ turn, level: "gefahr", text: `GEFAHR: Aktivsonar auf ${fmtBearing(bearing(pos, t.pos))}, ${d} Hex – ${threatName(t)} sucht dich.`, event: { art: "aktivsonar", zug: turn, quelle: threatName(t), peilung: bearing(pos, t.pos), hex: t.pos, entfernung: d } });
      continue;
    }
    if (deaf || !isSurfaceShip(t) || d > range || !hasLos(s.map, pos, t.pos)) continue;
    if (out.marks.some((m) => m.threatId === t.id && m.turn === turn)) continue;
    out.marks.push({ id: `sonar-${t.id}-${turn}`, kind: t.type, label: markLabel(t).replace("?", ""), pos: t.pos, source: "sonar", turn, threatId: t.id, ...(t.variant ? { variant: t.variant } : {}) });
    out.messages.push({ turn, level: "vorsicht", text: `Sonar: ${threatName(t)} auf ${fmtBearing(bearing(pos, t.pos))}, ${d} Hex.${d <= R.sub.torpedo.range ? " In Torpedoreichweite." : ""}`, event: { art: "sonar", zug: turn, quelle: threatName(t), peilung: bearing(pos, t.pos), hex: t.pos, entfernung: d } });
  }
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
    if (m.kind === "batterie" || m.kind === "minenfeld" || m.source === "ziel" || m.variant || (m.source !== "lagebrief" && m.turn !== s.turn - 1)) continue;
    const sensor = R.sensors[m.kind];
    const fake: Threat = { id: m.id, type: m.kind, side: "", pos: m.pos, alive: true, ammo: 0, active: true, dir: 1, row: m.pos.r };
    const d = dist(m.pos, at);
    const shadowed = sensor.los && !hasLos(s.map, m.pos, at);
    const env = envOf(s);
    const ev = evalSignature(s.ship, o, env, heading, at, fake, R, o.jam && (R.radarSensors as string[]).includes(m.kind));
    const dd = Math.round(d * (sensor.distFactor ?? 1));
    const prob = !ev || d > sensorRange(m.kind, env, R) || shadowed ? 0 : detectionChance(ev.value, dd, threshold);
    out.push({ markId: m.id, label: `${THREAT_NAMES[m.kind]} (${m.label})`, prob, shadowed });
  }
  return out;
}
