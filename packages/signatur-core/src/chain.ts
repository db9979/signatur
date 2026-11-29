// Die Kette (Vorlage 6): je gegnerischer Seite ein Stand 0–5. Sensoren bringen sie bis „Verfolgen“ (2), darüber
// braucht es Meldung an einen Schützen (3), Feuerlösung in Waffenreichweite (4) und eine stehende Spur (5).
import type { Hex } from "./hex.ts";
import { angleDiff, bearing, dist } from "./hex.ts";
import type { Rules } from "./rules.ts";
import type { ContactRecord, Depth, Side, Threat } from "./types.ts";
import { unitKey, unitPositional, weaponOf } from "./units.ts";

/** Ziel der Kette: Schiff oder eigenes U-Boot (mit Tiefe); bestimmt, welche Schützen wirken können. */
export interface ChainCtx {
  sub: boolean;
  depth?: Depth;
}

export const CHAIN_NAMES = ["unbekannt", "Erfassen", "Verfolgen", "Melden", "Zuweisen", "Wirkung"] as const;

/** Schützen dieser Seite, die noch Munition haben. */
export function shooters(side: Side, threats: Threat[], R?: Rules, ctx: ChainCtx = { sub: false }): Threat[] {
  return threats.filter((t) => {
    if (t.side !== side.id || !t.alive || t.ammo <= 0 || t.holdFire) return false;
    if (!R) return t.type === "batterie" || t.type === "uboot" || t.type === "schnellboot";
    return !!weaponOf(t, ctx.sub, ctx.depth, R);
  });
}

export function weaponRange(t: Threat, R: Rules, ctx: ChainCtx = { sub: false }): number {
  if (!t.variant && !ctx.sub) {
    if (t.type === "batterie") return R.battery.range;
    if (t.type === "schnellboot") return R.fastBoat.range;
    if (t.type === "uboot") return R.uboot.torpedoRange;
  }
  return weaponOf(t, ctx.sub, ctx.depth, R)?.range ?? 0;
}

/** Ort, den die Seite aus den Kontakten dieses Zugs ableitet: eigene Ortung schlägt Fischermeldung (die kann falsch sein). */
export function contactFix(hits: ContactRecord[], shipPos: Hex, R: Rules): Hex | null {
  const pos = hits.filter((c) => isPositional(c, R));
  if (!pos.length) return null;
  const own = pos.find((c) => !c.reported);
  if (own) return own.at ?? shipPos;
  return (pos[0] as ContactRecord).reported ?? shipPos;
}

/** Liefert der Kontakt einen Ort? Peilstationen nur bei starker Abstrahlung (ab fixFrom). */
export function isPositional(c: ContactRecord, R: Rules): boolean {
  return unitPositional(unitKey(c), c.value, R);
}

export interface ChainResult {
  from: number;
  to: number;
  launch: Threat | null;
  where: Hex | null; // Ort, auf den die Seite zielt
  events: string[];
}

/** Eingriffe des Spielers vor der gegnerischen Runde: Haken schlagen und Zuweisen brechen. */
export function playerBreaks(
  side: Side,
  moved: number,
  courseChange: number,
  emissionStill: boolean,
  R: Rules,
): string[] {
  const ev: string[] = [];
  if (side.chain >= 3 && moved >= R.haken.minHex && courseChange >= R.haken.minTurnDeg) {
    side.chain = 2;
    side.report = null;
    side.assigned = null;
    ev.push("Haken geschlagen: Meldung ungültig, Kette fällt auf Verfolgen.");
  } else if (side.chain === 4 && emissionStill && courseChange >= R.assignBreak.minTurnDeg) {
    side.chain = 3;
    side.assigned = null;
    ev.push("Still und Kurswechsel: Feuerlösung verloren, Kette fällt auf Melden.");
  }
  return ev;
}

/** Fortschreiben nach den Entdeckungswürfen dieses Zugs. */
export function advanceChain(
  side: Side,
  contacts: ContactRecord[],
  threats: Threat[],
  shipPos: Hex,
  turn: number,
  R: Rules,
  ctx: ChainCtx = { sub: false },
): ChainResult {
  const from = side.chain;
  const events: string[] = [];
  const hits = contacts.filter((c) => c.hit && c.side === side.id);
  const posHits = hits.filter((c) => isPositional(c, R));
  const fix = contactFix(hits, shipPos, R) ?? shipPos;
  let launch: Threat | null = null;
  if (posHits.length) {
    side.track = fix;
    side.fixes = [...(side.fixes ?? []), { pos: fix, turn }].slice(-4);
    if (side.chain >= 3) side.report = { pos: fix, turn };
  }
  const reportFresh = !!side.report && turn - side.report.turn <= R.chain.reportMaxAge;
  // Ab „Melden“ trägt eine frische Meldung die Kette einen Zug weiter, auch ohne neuen Kontakt (Option).
  const carried = !hits.length && R.chain.reportCarries && side.chain >= 3 && reportFresh;
  if (!hits.length && !carried) {
    if (side.chain > 0) {
      side.chain = side.chain >= 3 && R.chain.reportCarries ? 2 : side.chain - 1;
      events.push(from >= 3 && R.chain.reportCarries ? "Meldung veraltet: Kette fällt auf Verfolgen." : "Kein Kontakt: Spur verblasst.");
    }
    if (side.chain < 3) side.report = null;
    if (side.chain < 4) side.assigned = null;
    if (side.chain === 0) side.track = null;
    side.maxChain = Math.max(side.maxChain, side.chain);
    return { from, to: side.chain, launch, where: null, events };
  }
  const where = posHits.length || !side.report ? fix : side.report.pos;
  const guns = shooters(side, threats, R, ctx);
  const located = posHits.length > 0 || carried;
  // Schrittbudget: mehrere Sensoren im selben Zug treiben die Kette schneller voran.
  let budget = Math.max(1, Math.min(hits.length, R.chain.maxSensorSteps));
  let stageSteps = 0; // Schritte oberhalb von „Verfolgen“ in diesem Zug
  while (budget > 0 || (R.chain.reportSameTurn && side.chain === 2 && budget === 0 && stageSteps === 0)) {
    if (side.chain < R.chain.sensorCap) {
      if (budget === 0) break;
      const cap = posHits.length ? R.chain.sensorCap : Math.min(R.chain.sensorCap, R.chain.peilCap);
      if (side.chain >= cap) break;
      side.chain++;
      budget--;
      continue;
    }
    if (!located) break;
    // Oberhalb von 2: nach Vorlage ein Schritt je Zug; mit multiStage kostet jeder Schritt Budget.
    if (!R.chain.multiStage && stageSteps > 0) break;
    if (!R.chain.multiStage && from < 2 && !(R.chain.reportSameTurn && side.chain === 2)) break;
    if (side.chain === 2) {
      if (!guns.length || !posHits.length) break;
      side.chain = 3;
      side.report = { pos: fix, turn };
      events.push("Spur an den Schützen gemeldet.");
      if (R.chain.reportSameTurn) {
        // Melden geschieht automatisch und kostet keinen Schritt.
        stageSteps++;
        continue;
      }
    } else if (side.chain === 3) {
      const fresh = side.report && turn - side.report.turn <= R.chain.reportMaxAge;
      const inRange = guns
        .filter((g) => dist(g.pos, where) <= weaponRange(g, R, ctx))
        .sort((a, b) => dist(a.pos, where) - dist(b.pos, where));
      if (!fresh || !inRange[0]) break;
      side.chain = 4;
      side.assigned = inRange[0].id;
      events.push("Waffe zugewiesen: Feuerlösung steht.");
    } else if (side.chain === 4) {
      // Abschuss erst im Zug nach dem Zuweisen, wenn die Spur noch steht (0.7.0: Mehrspieler-Jäger ohne
      // Feuerbefehl hält die Feuerlösung, ohne zu schießen).
      if (from !== 4 || side.noLaunch) break;
      // Stufe 3, U-Jagd: die Gruppe teilt die Feuerlösung – ist der zugewiesene Schütze außer Reichweite, schießt ein anderer.
      const g =
        guns.find((x) => x.id === side.assigned && dist(x.pos, where) <= weaponRange(x, R, ctx)) ??
        (ctx.sub ? guns.filter((x) => dist(x.pos, where) <= weaponRange(x, R, ctx)).sort((p, q) => dist(p.pos, where) - dist(q.pos, where))[0] : undefined);
      if (g) {
        launch = g;
        side.chain = 5;
        events.push("Abschuss!");
      } else {
        side.chain = 3;
        side.assigned = null;
      }
      break;
    } else break;
    stageSteps++;
    budget--;
  }
  side.maxChain = Math.max(side.maxChain, side.chain);
  return { from, to: side.chain, launch, where, events };
}

/** Nach dem Abschuss: Schütze lädt nach, die Meldung steht noch. */
export function afterLaunch(side: Side, R: Rules): void {
  side.chain = Math.min(side.chain, R.chain.afterLaunch);
  if (side.chain < 4) side.assigned = null; // bei Stand 4 bleibt die Feuerlösung stehen
}

/** Kursänderung zwischen alter Fahrtrichtung und neuer Gesamtrichtung des Zugs. */
export function courseChange(prevHeading: number, from: Hex, to: Hex, hadHeading: boolean): number {
  if (!hadHeading || (from.c === to.c && from.r === to.r)) return 0;
  return angleDiff(prevHeading, bearing(from, to));
}
