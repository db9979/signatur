// Waffen und Gegenseite (REGELN 21): eigene Minen zünden unter gegnerischen Schiffen, abgeschossene Aufklärer werden
// verzögert ersetzt. Reine Bausteine für resolveTurn.
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing, key, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { bfs, pathTo } from "./map.ts";
import type { ChainCtx } from "./chain.ts";
import { CHAIN_NAMES } from "./chain.ts";
import { isAir, splitUnit, startAmmo, threatName, unitKey } from "./units.ts";
import { verrat } from "./waffen.ts";
import type { AttackRecord, GameState, Message, WaffenRecord } from "./types.ts";

/** Fällige Ersatz-Aufklärer starten (vor der gegnerischen Runde). Hubschrauber nur, solange ihr Schiff schwimmt. */
export function ersatzStarten(s: GameState, R: Rules): void {
  if (!s.ersatz?.length) return;
  const due = s.ersatz.filter((e) => e.zug <= s.turn);
  s.ersatz = s.ersatz.filter((e) => e.zug > s.turn);
  if (!s.ersatz.length) delete s.ersatz;
  const sub = s.ship.cls === "uboot";
  for (const e of due) {
    const home = e.home ? s.threats.find((t) => t.id === e.home && t.alive) : undefined;
    if (e.home && !home) continue;
    const row = Math.max(0, Math.min(s.map.rows - 1, e.row));
    const pos: Hex = home ? home.pos : { c: s.ship.pos.c > s.map.cols / 2 ? 0 : s.map.cols - 1, r: row };
    const { type, variant } = splitUnit(e.unit);
    s.threats.push({ id: e.id, type, side: e.side, pos, alive: true, ammo: startAmmo(e.unit, sub, R), active: true, dir: pos.c === 0 ? 1 : -1, row, justArrived: true, ...(variant ? { variant } : {}), ...(e.home ? { homeId: e.home } : {}) });
  }
}

/** Positionen vor der gegnerischen Bewegung (für die Minenprüfung). */
export function positionen(s: GameState): Record<string, Hex> {
  return Object.fromEntries(s.threats.filter((t) => t.alive).map((t) => [t.id, t.pos]));
}

export interface MinenErgebnis {
  records: WaffenRecord[];
  attacks: AttackRecord[];
  messages: Message[];
}

/** Nach der gegnerischen Bewegung: befährt eine Einheit ein Feld mit eigener Mine, zündet diese mit `hit` (je Einheit
 *  und Zug ein Wurf). Eine Detonation verrät das Minenfeld (Kette Küste +1 mit Ortung dort, höchstens Verfolgen). */
export function eigeneMinen(rng: Rng, s: GameState, vorher: Record<string, Hex>, R: Rules, ctx: ChainCtx): MinenErgebnis {
  const out: MinenErgebnis = { records: [], attacks: [], messages: [] };
  const minen = (s.eigeneMinen ?? []).filter((m) => m.scharf);
  if (!minen.length) return out;
  const turn = s.turn;
  for (const t of s.threats) {
    const from = vorher[t.id];
    if (!t.alive || !from || isAir(t) || t.type === "minenfeld" || same(from, t.pos)) continue;
    const weg = pathTo(bfs(s.map, from, dist(from, t.pos) + 3), t.pos) ?? [t.pos];
    for (const m of minen) {
      if (!m.scharf || !weg.some((h) => key(h) === key(m.pos))) continue;
      if (!chance(rng, R.waffen.minen.hit)) continue;
      m.scharf = false;
      t.alive = false;
      (s.verluste ??= []).push({ id: t.id, unit: unitKey(t), zug: turn, pos: m.pos, durch: "mine" });
      const k = verrat(s, m.pos, R.waffen.minen.kette, 2, R, ctx);
      const name = threatName(t);
      const line = `Detonation an deiner Mine (Peilung ${fmtBearing(bearing(s.ship.pos, m.pos))}, ${dist(s.ship.pos, m.pos)} Hex): ein Schiff ist getroffen.`;
      out.records.push({ art: "mine", zug: turn, at: m.pos, ziel: t.id, zielName: name, treffer: true, chance: R.waffen.minen.hit, sig: [], kette: k, detonation: true });
      out.attacks.push({ turn, by: "spieler", kind: "eigene_mine", target: t.id, count: 1, hits: 1, lines: ["Eigene Mine zündete – ein Schiff getroffen.", `Wahre Lage: ${name} versenkt. Gegnersicht: Minenverdacht am Feld – Kette Küste ${k.vorher} → ${k.nachher}.`] });
      out.messages.push({ turn, level: "info", text: line, event: { art: "mine_detoniert", zug: turn, hex: m.pos, ok: true, waffe: "mine", quelle: "Mine" } });
      if (k.nachher > k.vorher) out.messages.push({ turn, level: "vorsicht", text: `Die Küste weiß jetzt von Minen dort – Kette ${CHAIN_NAMES[k.vorher]} → ${CHAIN_NAMES[k.nachher]}.`, event: { art: "verrat", zug: turn, kette: k.nachher, hex: m.pos, waffe: "mine", quelle: "Mine" } });
      if (t.variant === "geleitzug" && s.objective) {
        s.objective.convoyHit = true;
        out.messages.push({ turn, level: "info", text: "Geleitzug getroffen! Jetzt absetzen: Nord- oder Südrand.", event: { art: "auftrag", zug: turn } });
      }
      break;
    }
  }
  return out;
}
