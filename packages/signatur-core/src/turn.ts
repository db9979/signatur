// Bausteine eines Zugs (Stufe 3), ausgelagert aus game.ts: Ereignisse markieren, Minentreffer, Versorger- und
// Frachter-Signaturen, Verrat durch eigenen Torpedo, Missionsfortschritt am Ende des Zugs.
import type { Hex } from "./hex.ts";
import { same } from "./hex.ts";
import type { Rules } from "./rules.ts";
import type { TargetInfo } from "./detection.ts";
import { shooters } from "./chain.ts";
import { applyDamage } from "./defense.ts";
import { envOf } from "./env.ts";
import { escortSignatureParts } from "./escort.ts";
import { quietTurn } from "./mission.ts";
import type { ContactRecord, Depth, GameState, Message, Orders, PlayerEvent, TurnRecord } from "./types.ts";

/** Strukturiertes Ereignis an Meldungen hängen, die noch keins haben. */
export function tag(list: Message[], event: PlayerEvent): void {
  for (const m of list) m.event ??= { ...event };
}

export function mineHits(s: GameState, record: TurnRecord, messages: Message[], sub: boolean, R: Rules): void {
  for (const m of record.mines) {
    record.events.push(`Minenfeld bei ${m.at.c},${m.at.r}: ${m.sig === "magnetik" ? "Magnetik" : "Akustik"} ${m.value} → braucht ${m.need}, gewürfelt ${m.roll}${m.hit ? " – TREFFER" : ""}`);
    if (!m.hit) continue;
    applyDamage(s.ship, sub ? R.sub.damage.mine : R.damage.mine, 1);
    record.attacks.push({ turn: s.turn, by: m.threatId, kind: "mine", count: 1, hits: 1, lines: ["MINE! Treffer im Flachwasser."] });
    messages.push({ turn: s.turn, level: "gefahr", text: "MINE! Treffer im Flachwasser – Feuer an Bord.", event: { art: "mine", zug: s.turn, hex: m.at, ok: false } });
    s.marks.push({ id: `mine-${m.threatId}-${s.turn}`, kind: "minenfeld", label: "Minen!", pos: m.at, source: "mine", turn: s.turn });
  }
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

