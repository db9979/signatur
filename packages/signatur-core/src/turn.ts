// Bausteine eines Zugs (Stufe 3), ausgelagert aus game.ts: Ereignisse markieren, Minentreffer, Versorger- und
// Frachter-Signaturen, Verrat durch eigenen Torpedo, Missionsfortschritt am Ende des Zugs.
import type { Hex } from "./hex.ts";
import { neighbors, same } from "./hex.ts";
import { terrain } from "./map.ts";
import type { Rules } from "./rules.ts";
import type { TargetInfo } from "./detection.ts";
import { CHAIN_NAMES, shooters } from "./chain.ts";
import { threatName } from "./units.ts";
import { applyDamage } from "./defense.ts";
import { envOf } from "./env.ts";
import { escortSignatureParts } from "./escort.ts";
import { quietTurn } from "./mission.ts";
import type { ContactRecord, Depth, GameState, Message, Orders, PlayerEvent, Side, Threat, TurnRecord } from "./types.ts";

/** Strukturiertes Ereignis an Meldungen hängen, die noch keins haben. */
export function tag(list: Message[], event: PlayerEvent): void {
  for (const m of list) m.event ??= { ...event };
}

export function mineHits(s: GameState, record: TurnRecord, messages: Message[], sub: boolean, R: Rules): void {
  for (const m of record.mines) {
    record.events.push(`Minenfeld bei ${m.at.c},${m.at.r}: ${m.sig === "magnetik" ? "Magnetik" : "Akustik"} ${m.value} → braucht ${m.need}, gewürfelt ${m.roll}${m.hit ? " – TREFFER" : ""}`);
    if (!m.hit) continue;
    const dmg = sub ? R.sub.damage.mine : R.damage.mine;
    applyDamage(s.ship, dmg, 1);
    record.attacks.push({ turn: s.turn, by: m.threatId, kind: "mine", count: 1, hits: 1, lines: ["MINE! Treffer im Flachwasser."], detail: { anzahl: 1, treffer: 1, schaden: dmg, ziel: "schiff" } });
    messages.push({ turn: s.turn, level: "gefahr", text: "MINE! Treffer im Flachwasser – Feuer an Bord.", event: { art: "mine", zug: s.turn, hex: m.at, ok: false } });
    s.marks.push({ id: `mine-${m.threatId}-${s.turn}`, kind: "minenfeld", label: "Minen!", pos: m.at, source: "mine", turn: s.turn });
    suspectMines(s, m.at, messages);
  }
}

/** 0.6.0: Nach einem Minentreffer gelten die flachen Nachbarfelder als vermint (Spielerwissen, Marke „Minen?“). */
export function suspectMines(s: GameState, at: Hex, messages: Message[]): void {
  const fresh = neighbors(at).filter((h) => terrain(s.map, h) === "flach" && !s.marks.some((m) => m.source === "mine" && same(m.pos, h)));
  for (const h of fresh) s.marks.push({ id: `minenverdacht-${h.c}-${h.r}`, kind: "minenfeld", label: "Minen?", pos: h, source: "mine", turn: s.turn, verdacht: true });
  if (fresh.length) messages.push({ turn: s.turn, level: "vorsicht", text: `Minen vermutet: ${fresh.length} flache Nachbar${fresh.length === 1 ? "feld" : "felder"} markiert – dort nicht hinein.`, event: { art: "mine", zug: s.turn, hex: at, quelle: "Minenverdacht" } });
}

export function escortSignatureValues(s: GameState, env: ReturnType<typeof envOf>, R: Rules) {
  const p = escortSignatureParts(s.escort as NonNullable<GameState["escort"]>, env, R);
  return { radar: p.radar.value, ir: p.ir.value, akustik: p.akustik.value, magnetik: p.magnetik.value, sicht: p.sicht.value, abstrahlung: p.abstrahlung.value };
}

export function freighterParts(R: Rules): TargetInfo["parts"] {
  const p = (v: number) => ({ base: v, mods: [], weather: 0, envMods: [], value: v });
  return { radar: p(5), ir: p(4), akustik: p(5), magnetik: p(5), sicht: p(5), abstrahlung: p(R.emission.begrenzt.abstrahlung) };
}

/** Eigener Torpedoabschuss verrät den Ort: die Küste kennt ihn sofort (Kette mindestens 2, mit Schütze 3). */
export function revealTo(s: GameState, at: Hex, turn: number, R: Rules, ctx: { sub: boolean; depth?: Depth }): void {
  const side = s.sides.find((x) => x.id === "kueste");
  if (!side) return;
  side.track = at;
  side.fixes = [...(side.fixes ?? []), { pos: at, turn }].slice(-4);
  side.chain = Math.max(side.chain, 2);
  if (shooters(side, s.threats, R, ctx).length) {
    side.chain = Math.max(side.chain, 3);
    side.report = { pos: at, turn };
  }
  side.maxChain = Math.max(side.maxChain, side.chain);
}

/** 0.6.0 (Spieltest): Springt eine Kette um mehr als 1, erklärt eine Meldung den Sprung – mit den Sensoren, die dich
 *  in diesem Zug hatten; nicht hörbare (Peilstation, U-Boot, Fischer, Horchkette …) werden eigens genannt. */
export function chainJump(side: Side, from: number, to: number, contacts: ContactRecord[], threats: Threat[], turn: number, R: Rules): Message | null {
  if (to - from < 2 || side.id === "minen") return null;
  const by = [...new Set(contacts.filter((c) => c.hit && c.side === side.id).map((c) => c.threatId))].map((id) => threats.find((t) => t.id === id)).filter((t): t is Threat => !!t);
  const silent = (t: Threat) => (t.variant ? ["horchkette", "funkpeil", "handel", "geleitzug"].includes(t.variant) : !R.sensors[t.type].emits);
  const unheard = [...new Set(by.filter(silent).map((t) => threatName(t)))];
  const heard = [...new Set(by.filter((t) => !silent(t)).map((t) => threatName(t)))];
  const who = side.id === "kueste" ? "Die Küste" : "Ein U-Boot";
  const why = unheard.length
    ? `Meldung von ${unheard.join(" und ")}, ${unheard.length === 1 ? "den" : "die"} du nicht hören konntest`
    : heard.length > 1
      ? `mehrere Sensoren zugleich (${heard.join(", ")})`
      : `${heard[0] ?? "ein Sensor"} hatte dich und meldete sofort`;
  return { turn, level: "vorsicht", text: `KETTE: ${who} springt von ${CHAIN_NAMES[from]} auf ${CHAIN_NAMES[to]} – ${why}.`, event: { art: "kettensprung", zug: turn, kette: to, quelle: [...unheard, ...heard].join(", ") || undefined } };
}

/** Missionsfortschritt am Ende des Zugs: Lauschposten, Treffpunkt, Abschütteln, Geleit. */
export function missionAfterTurn(s: GameState, moved: boolean, o: Orders, contacts: ContactRecord[], messages: Message[], R: Rules): void {
  const ob = s.objective;
  if (!ob) return;
  const turn = s.turn;
  if (ob.mission === "lauschposten" && ob.phase !== "zurueck") {
    if (ob.target && same(s.ship.pos, ob.target)) ob.phase = "lauschen";
    if (quietTurn(s, moved, o.emission === "still", s.ship.depth === "aufgetaucht")) {
      ob.quiet++;
      messages.push({ turn, level: "info", text: `Lauschposten: ${ob.quiet} von ${ob.quietNeed} stillen Zügen.` });
      if (ob.quiet >= ob.quietNeed) {
        ob.phase = "zurueck";
        messages.push({ turn, level: "info", text: "Genug gehört. Zurück zum Südrand!" });
      }
    }
  }
  if (ob.mission === "treffpunkt" && ob.target && ob.meetTurn !== null && turn >= ob.meetTurn && same(s.ship.pos, ob.target)) {
    const seen = contacts.some((c) => c.hit && c.target !== "frachter");
    if (seen) messages.push({ turn, level: "vorsicht", text: "Treffpunkt: du wirst erfasst – der Versorger dreht ab und versucht es im nächsten Zug." });
    else {
      ob.met = true;
      s.status = "durchbruch";
      ob.phase = "fertig";
      messages.push({ turn, level: "info", text: "Treffpunkt: Übergabe ungesehen gelungen – Auftrag erfüllt." });
    }
  }
  if (ob.mission === "abschuetteln") {
    ob.zeroTurns = s.sides.every((x) => x.chain === 0) ? ob.zeroTurns + 1 : 0;
    if (ob.zeroTurns >= R.missions.abschuetteln.zeroNeed) {
      s.status = "durchbruch";
      ob.phase = "fertig";
      messages.push({ turn, level: "info", text: "Abgeschüttelt: niemand verfolgt dich mehr – Auftrag erfüllt." });
    }
  }
  if (ob.mission === "geleit" && ob.shipArrived && s.escort?.arrived) {
    s.status = "durchbruch";
    ob.phase = "fertig";
    messages.push({ turn, level: "info", text: "Geleit erfüllt: Schiff und Versorger sind durch." });
  }
}

