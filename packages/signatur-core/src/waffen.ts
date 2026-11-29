// Waffen (REGELN 21): Luftabwehr gegen Aufklärer, Seezielflugkörper, U-Jagd vom eigenen Schiff, Minen legen (U-Boot).
// Jede Waffe kann ein Kettenglied brechen, verrät aber den Ort: Signaturaufschlag im Zug (waffen-sig.ts) und eine
// Ortung der Küste am eigenen Feld (Kette + n, höchstens bis Melden mit bereitem Schützen, sonst bis Verfolgen).
// Reine Bausteine für resolveTurn; Ziele nur aus eigenen Ortungen (Spielerwissen).
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { terrain } from "./map.ts";
import type { ChainCtx } from "./chain.ts";
import { CHAIN_NAMES, shooters } from "./chain.ts";
import { threatName, unitKey } from "./units.ts";
import { WAFFEN_NAMEN, waffenRegel, waffenSig } from "./waffen-sig.ts";
import type { AttackRecord, GameState, Mark, Message, Orders, ShipState, SigKey, Threat, UnitKey, WaffenArt, WaffenRecord } from "./types.ts";

export { WAFFEN_NAMEN, waffenSig } from "./waffen-sig.ts";

const SIG_KURZ: Record<SigKey, string> = { radar: "Radar", ir: "IR", akustik: "Akustik", magnetik: "Magnetik", sicht: "Sicht", abstrahlung: "Abstrahlung" };

/** Vorrat einer Waffe (fehlt das Feld im Spielstand: aus Klasse und Ausrüstung). */
export function waffenVorrat(ship: ShipState, art: WaffenArt, R: Rules): number {
  const has = (k: ShipState["equipment"][number]) => ship.equipment.includes(k);
  switch (art) {
    case "fla":
      return ship.cls === "uboot" ? 0 : ship.flaFk;
    case "seeziel":
      return ship.seeziel ?? (has("seeziel") ? R.waffen.seeziel.vorrat : 0);
    case "ujagd":
      return ship.ujagd ?? (ship.cls === "fregatte" ? R.waffen.ujagd.fregatte : 0) + (has("ujagd") ? R.waffen.ujagd.plus : 0);
    case "mine":
      return ship.minen ?? (has("ubMinen") ? R.waffen.minen.vorrat : 0);
  }
}

/** Waffen, die das Schiff überhaupt hat (Klasse und Ausrüstung), unabhängig vom Vorrat. */
export function waffenAn(ship: ShipState, R: Rules): WaffenArt[] {
  if (ship.cls === "uboot") return ship.equipment.includes("ubMinen") ? ["mine"] : [];
  const out: WaffenArt[] = [];
  if (R.classes[ship.cls].flaFk > 0) out.push("fla");
  if (ship.equipment.includes("seeziel")) out.push("seeziel");
  if (ship.cls === "fregatte" || ship.equipment.includes("ujagd")) out.push("ujagd");
  return out;
}

const fresh = (s: GameState, m: Mark) => !!m.threatId && m.turn >= s.turn - 1;

function seezielKey(m: Mark): UnitKey | null {
  if (m.variant) return m.variant === "zerstoerer" || m.variant === "ujagdfregatte" || m.variant === "geleitzug" ? m.variant : null;
  return m.kind === "schnellboot" ? "schnellboot" : null;
}

/** Ziele einer Waffe: eigene Ortungen (Radar, Ausguck, Hubschrauber, Sonar) aus dem letzten Zug in Reichweite. */
export function waffenZiele(s: GameState, art: WaffenArt, R: Rules): Mark[] {
  const pos = s.ship.pos;
  const W = R.waffen;
  const list = s.marks.filter((m) => {
    if (!fresh(s, m)) return false;
    if (art === "fla") return m.kind === "aufklaerer" && (!m.variant || m.variant === "ujagdheli") && ["radar", "sicht", "heli"].includes(m.source) && dist(m.pos, pos) <= W.fla.range;
    if (art === "seeziel") return !!seezielKey(m) && ["radar", "sicht", "heli"].includes(m.source) && dist(m.pos, pos) <= W.seeziel.range;
    if (art === "ujagd") return m.kind === "uboot" && !m.variant && (m.source === "sonar" || m.source === "heli") && dist(m.pos, pos) <= W.ujagd.range;
    return false;
  });
  // je Einheit nur die jüngste Ortung
  const seen = new Set<string>();
  return list.sort((a, b) => b.turn - a.turn).filter((m) => !seen.has(m.threatId as string) && !!seen.add(m.threatId as string));
}

/** Trefferchance gegen eine Marke (Luftabwehr: alle Fla-FK des Einsatzes zusammen). */
export function trefferChance(s: GameState, art: WaffenArt, mark: Mark | null, R: Rules): number {
  const W = R.waffen;
  if (art === "fla") return 1 - (1 - W.fla.hit) ** Math.max(0, Math.min(W.fla.missiles, s.ship.flaFk));
  if (art === "seeziel") return 1 - ((mark && W.seeziel.abwehr[seezielKey(mark) ?? "schnellboot"]) ?? 0);
  if (art === "ujagd") return Math.min(0.95, W.ujagd.hit + (mark?.source === "heli" ? W.ujagd.heliBonus : 0));
  return W.minen.hit;
}

export interface WaffenVorschau {
  art: WaffenArt;
  name: string;
  kp: number;
  vorrat: number;
  chance: number | null; // null: kein Ziel gewählt (Minen: Chance je Gegner)
  sig: { sig: SigKey; delta: number }[];
  kette: number; // Kette Küste + n
  ketteBis: "Verfolgen" | "Melden";
  text: string; // „verrät dich: IR +2, Sicht +2 · Kette Küste +2“
}

/** Hört eine Funkpeilstelle der Küste die freie Abstrahlung der Luftabwehr? (REGELN 21, Sim 11.7: offene See) */
export function funkHoert(s: GameState, R: Rules): boolean {
  return s.threats.some((t) => t.alive && t.variant === "funkpeil" && t.side === "kueste" && dist(t.pos, s.ship.pos) <= R.units.funkpeil.range);
}

/** Kosten und Folgen einer Waffe vor dem Zug (für die Anzeige). */
export function waffenVorschau(s: GameState, art: WaffenArt, ziel: string | null, R: Rules): WaffenVorschau {
  const rule = waffenRegel(art, R);
  const mark = ziel ? (s.marks.find((m) => m.id === ziel) ?? null) : null;
  const sig = waffenSig({ waffe: { art } }, R);
  const kette = art === "mine" ? 0 : rule.kette;
  const side = s.sides.find((x) => x.id === "kueste");
  const guns = side ? shooters(side, s.threats, R, { sub: s.ship.cls === "uboot", depth: s.ship.depth }).length > 0 : false;
  const ketteBis = art === "fla" || art === "seeziel" ? (guns ? "Melden" : "Verfolgen") : "Verfolgen";
  const funk = art === "fla" && funkHoert(s, R);
  const nachTreffer = funk ? `Funkpeilstelle hört dich: auch nach Treffer +${R.waffen.fla.funk.kette}${R.waffen.fla.funk.bruch ? "" : ", Meldung bleibt"}` : `nach Treffer +${R.waffen.fla.ketteTreffer}`;
  const sigText = sig.map((x) => `${SIG_KURZ[x.sig]} +${x.delta}`).join(", ");
  const text =
    art === "mine"
      ? `verrät dich: ${sigText} beim Legen · zündet sie, Kette Küste +${rule.kette} am Minenfeld`
      : `verrät dich: ${sigText} · Kette Küste +${kette}${art === "fla" ? ` (${nachTreffer})` : ""}`;
  return { art, name: WAFFEN_NAMEN[art], kp: rule.kp, vorrat: waffenVorrat(s.ship, art, R), chance: art === "mine" ? R.waffen.minen.hit : mark ? trefferChance(s, art, mark, R) : null, sig, kette, ketteBis, text };
}

/** Prüft den Waffenbefehl (null = in Ordnung). */
export function validateWaffe(s: GameState, o: Orders, R: Rules): string | null {
  const w = o.waffe;
  if (!w) return null;
  if (o.gunTarget || o.torpedoTarget) return "Nur eine Waffe je Zug.";
  if (!waffenAn(s.ship, R).includes(w.art)) return w.art === "mine" ? "Minen legen kann nur das U-Boot mit Minen an Bord." : w.art === "seeziel" ? "Seezielflugkörper brauchen die Ausrüstung." : w.art === "ujagd" ? "U-Jagd: die Korvette braucht Leichttorpedos (Ausrüstung)." : "Diese Waffe hat dein Schiff nicht.";
  if (waffenVorrat(s.ship, w.art, R) <= 0) return `Kein Vorrat mehr: ${WAFFEN_NAMEN[w.art]}.`;
  if (w.art === "mine") {
    const t = terrain(s.map, s.ship.pos);
    if (t !== "flach" && t !== "eng") return "Minen nur in Flachwasser oder Engstelle.";
    if ((s.eigeneMinen ?? []).some((m) => m.scharf && same(m.pos, s.ship.pos))) return "Hier liegt schon eine eigene Mine.";
    return null;
  }
  if (w.art === "fla" && o.emission !== "frei") return "Luftabwehr braucht freie Abstrahlung (Feuerleitradar).";
  if (!w.ziel || !waffenZiele(s, w.art, R).some((m) => m.id === w.ziel)) return "Kein gültiges Ziel: erst selbst orten, dann in Reichweite schießen.";
  return null;
}

/** Ort verraten: Ortung der Küste am Feld `at`, Kette + steps (höchstens bis Melden mit bereitem Schützen, sonst bis
 *  Verfolgen bzw. bis `cap`). Liefert Stand vorher/nachher. */
export function verrat(s: GameState, at: Hex, steps: number, cap: number, R: Rules, ctx: ChainCtx): { side: string; vorher: number; nachher: number } {
  const side = s.sides.find((x) => x.id === "kueste");
  if (!side) return { side: "kueste", vorher: 0, nachher: 0 };
  const vorher = side.chain;
  if (steps <= 0) return { side: side.id, vorher, nachher: vorher };
  side.track = at;
  side.fixes = [...(side.fixes ?? []), { pos: at, turn: s.turn }].slice(-4);
  const top = Math.min(cap, shooters(side, s.threats, R, ctx).length ? 3 : 2);
  side.chain = Math.max(side.chain, Math.min(top, side.chain + steps));
  if (side.chain >= 3) side.report = { pos: at, turn: s.turn };
  side.maxChain = Math.max(side.maxChain, side.chain);
  return { side: side.id, vorher, nachher: side.chain };
}

function verloren(s: GameState, t: Threat, art: WaffenArt): void {
  t.alive = false;
  (s.verluste ??= []).push({ id: t.id, unit: unitKey(t), zug: s.turn, pos: t.pos, durch: art });
}

export interface WaffenErgebnis {
  attack: AttackRecord;
  messages: Message[];
  record: WaffenRecord;
}

const KIND: Record<WaffenArt, AttackRecord["kind"]> = { fla: "fla", seeziel: "seeziel", ujagd: "ujagd", mine: "minenlegen" };

/** Waffe einsetzen (Beginn des Zugs, vom Ausgangsfeld). */
export function fireWaffe(rng: Rng, s: GameState, o: Orders, R: Rules, ctx: ChainCtx): WaffenErgebnis | null {
  const w = o.waffe;
  if (!w) return null;
  const ship = s.ship;
  const turn = s.turn;
  const at = ship.pos;
  const W = R.waffen;
  const name = WAFFEN_NAMEN[w.art];
  const sig = waffenSig(o, R);
  const ev = { zug: turn, quelle: name, waffe: w.art };
  const messages: Message[] = [];
  if (w.art === "mine") {
    ship.minen = waffenVorrat(ship, "mine", R) - 1;
    (s.eigeneMinen ??= []).push({ id: `eigenmine-${turn}`, pos: at, zug: turn, scharf: true });
    const line = `Mine gelegt (noch ${ship.minen}). Sie wartet auf das erste Schiff, das dieses Feld befährt.`;
    messages.push({ turn, level: "info", text: line, event: { art: "mine_gelegt", hex: at, ...ev } });
    return {
      attack: { turn, by: "spieler", kind: "minenlegen", count: 1, hits: 0, lines: [line, `Ausstoß gehört: Akustik +${W.minen.sig.akustik ?? 0} in diesem Zug.`] },
      messages,
      record: { art: "mine", zug: turn, at, treffer: false, chance: 1, sig, kette: { side: "kueste", vorher: s.sides.find((x) => x.id === "kueste")?.chain ?? 0, nachher: s.sides.find((x) => x.id === "kueste")?.chain ?? 0 } },
    };
  }
  const mark = s.marks.find((m) => m.id === w.ziel);
  const t = mark?.threatId ? s.threats.find((x) => x.id === mark.threatId) : undefined;
  if (!mark || !t) return null;
  const tName = threatName(t);
  const range = w.art === "fla" ? W.fla.range : w.art === "seeziel" ? W.seeziel.range : W.ujagd.range;
  const inRange = t.alive && dist(t.pos, at) <= range;
  const p = trefferChance(s, w.art, mark, R);
  let hit = false;
  let bruch: WaffenRecord["bruch"];
  let count = 1;
  const kueste = s.sides.find((x) => x.id === "kueste");
  const funk = w.art === "fla" && funkHoert(s, R);
  if (w.art === "fla") {
    const fired = Math.min(W.fla.missiles, ship.flaFk);
    ship.flaFk -= fired;
    ship.defenseUsed += fired;
    count = fired;
    for (let i = 0; i < fired && !hit; i++) hit = inRange && chance(rng, W.fla.hit);
    if (hit) {
      // Hatte der Aufklärer dich im letzten Zug, trug er die Meldung: sie ist gebrochen.
      const carried = s.log[s.log.length - 1]?.contacts.some((c) => c.threatId === t.id && c.hit);
      if (carried && kueste && kueste.chain >= 3 && (!funk || W.fla.funk.bruch)) {
        kueste.chain = 2;
        kueste.report = null;
        kueste.assigned = null;
        bruch = "melden";
      }
      if (t.variant !== "ujagdheli" || t.homeId) (s.ersatz ??= []).push({ id: `ersatz-${t.id}-${turn}`, unit: unitKey(t), zug: turn + (funk ? W.fla.funk.ersatz : W.fla.ersatz), side: t.side, row: t.pos.r, ...(t.homeId ? { home: t.homeId } : {}) });
    }
  } else if (w.art === "seeziel") {
    ship.seeziel = waffenVorrat(ship, "seeziel", R) - 1;
    hit = inRange && chance(rng, p);
    const side = s.sides.find((x) => x.id === t.side);
    if (hit && side && side.assigned === t.id) {
      side.chain = Math.min(side.chain, 3);
      side.assigned = null;
      bruch = "zuweisen";
    }
  } else {
    ship.ujagd = waffenVorrat(ship, "ujagd", R) - 1;
    hit = inRange && chance(rng, p);
    const side = s.sides.find((x) => x.id === t.side);
    if (hit && side && side.id !== "kueste") {
      side.chain = 0;
      side.report = null;
      side.track = null;
      side.assigned = null;
      bruch = "uboot";
    }
  }
  if (hit) verloren(s, t, w.art);
  const steps = w.art === "fla" ? (hit ? (funk ? W.fla.funk.kette : W.fla.ketteTreffer) : W.fla.kette) : w.art === "seeziel" ? W.seeziel.kette : W.ujagd.kette;
  const cap = w.art === "ujagd" || (w.art === "fla" && hit && !funk) ? 2 : 3;
  const k = verrat(s, at, steps, cap, R, ctx);
  const pct = Math.round(p * 100);
  const line = !inRange
    ? `${name}: ${tName} nicht mehr in Reichweite – Fehlschuss.`
    : hit
      ? w.art === "fla"
        ? `${name}: ${tName} abgeschossen (${pct} %).`
        : w.art === "seeziel"
          ? `${name}: Treffer – ${tName} ausgeschaltet (${pct} %).`
          : `${name}: Treffer – ${tName} versenkt (${pct} %).`
      : w.art === "seeziel"
        ? `${name}: ${tName} wehrt ab oder weicht aus (Treffer ${pct} %).`
        : `${name}: ${tName} verfehlt (${pct} %).`;
  messages.push({ turn, level: hit ? "info" : "vorsicht", text: line, event: { art: "eigener_schuss", ok: hit, hex: mark.pos, peilung: bearing(at, mark.pos), entfernung: dist(at, mark.pos), ...ev } });
  if (bruch) {
    const txt = bruch === "melden" ? "Meldung gebrochen: der Aufklärer trug deine Spur – die Küste fällt auf Verfolgen." : bruch === "zuweisen" ? "Feuerlösung gebrochen: der Schütze mit deiner Spur ist weg – die Küste fällt auf Melden." : "Das U-Boot ist versenkt – seine Kette erlischt.";
    messages.push({ turn, level: "info", text: txt, event: bruch === "uboot" ? { art: "eigener_schuss", ok: true, ...ev } : { art: "kette", kette: kueste?.chain ?? 0, ...ev } });
  }
  if (funk && hit) messages.push({ turn, level: "vorsicht", text: "Die Funkpeilstelle hört dein Feuerleitradar: die Küste weiß ohnehin, wo du bist – der Abschuss bricht keine Meldung, Ersatz kommt schneller.", event: { art: "kette", kette: kueste?.chain ?? 0, ...ev } });
  const sigText = sig.map((x) => `${SIG_KURZ[x.sig]} +${x.delta}`).join(", ");
  const verratText = `Abschuss verrät dich (${sigText}): die Küste hat deinen Ort – Kette ${CHAIN_NAMES[k.vorher]} → ${CHAIN_NAMES[k.nachher]}.`;
  messages.push({ turn, level: k.nachher >= 3 ? "gefahr" : "vorsicht", text: verratText, event: { art: "verrat", kette: k.nachher, hex: at, ...ev } });
  return {
    attack: { turn, by: "spieler", kind: KIND[w.art], count, hits: hit ? 1 : 0, target: t.id, lines: [line, `Gegnersicht: Abschuss gesehen bei Peilung ${fmtBearing(bearing(t.pos, at))} – Kette Küste ${k.vorher} → ${k.nachher}.`] },
    messages,
    record: { art: w.art, zug: turn, at, ziel: t.id, zielName: tName, treffer: hit, chance: p, sig, kette: k, ...(bruch ? { bruch } : {}) },
  };
}
