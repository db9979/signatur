// Mehrspieler „U-Boot gegen U-Jäger“ (VORLAGE-MEHRSPIELER 4): zusätzliche Befehle des Jägers – aktives Sonar der
// Fregatte (0 BP, verrät sie dem U-Boot mit Peilung und Entfernung), Tauchpunkt des Hubschraubers (1 BP, Sprung bis
// 4 Hex), Bojenfeld des Seefernaufklärers (1 BP) – und der automatische Zug des U-Boots bei Fristablauf.
// Reine Funktionen; das Bojenfeld ist eine horchende Einheit der Küste (Kern-Variante „horchkette“, ein Feld), die nach
// PARTIE.ujagd.bojenZuege verstummt.
import type { Hex } from "./hex.ts";
import { dist } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { inBounds, isWater } from "./map.ts";
import { defaultOrders } from "./ship.ts";
import { validateOrders } from "./game.ts";
import { fitOrders } from "./events.ts";
import { unitKey } from "./units.ts";
import type { GameState, Orders, Threat } from "./types.ts";
import { PARTIE } from "./partie-regeln.ts";

/** Befehle des Jägers, die es nur in „U-Boot gegen U-Jäger“ gibt (Teil von JaegerBefehle). */
export interface UjagdBefehle {
  aktiv?: string[]; // U-Jagd-Fregatten mit aktivem Sonar in diesem Zug (0 BP)
  bojen?: Record<string, Hex>; // Seefernaufklärer → Feld des Bojenfelds (1 BP je Feld)
}

const BOJEN = "bojen-";

/** Ist die Einheit ein Bojenfeld (vom Jäger abgeworfen)? */
export function istBojenfeld(t: { id: string }): boolean {
  return t.id.startsWith(BOJEN);
}

/** Abwurfzug eines Bojenfelds aus seiner Kennung `bojen-<aufklärer>-<zug>`. */
export function bojenZug(t: { id: string }): number {
  return Number(t.id.slice(t.id.lastIndexOf("-") + 1));
}

/** Noch verfügbare Bojenfelder eines Seefernaufklärers. */
export function bojenRest(s: GameState, aufklaerer: string): number {
  const used = s.threats.filter((t) => istBojenfeld(t) && t.id.startsWith(`${BOJEN}${aufklaerer}-`)).length;
  return Math.max(0, PARTIE.ujagd.bojenVorrat - used);
}

/** Letzter Zug, in dem ein Bojenfeld noch hört. */
export function bojenBis(t: { id: string }): number {
  return bojenZug(t) + PARTIE.ujagd.bojenZuege - 1;
}

/** Prüfung der U-Jagd-Befehle (Bewegen prüft partie.ts). null = gültig. */
export function checkUjagdBefehle(s: GameState, b: UjagdBefehle): string | null {
  const aktiv = b.aktiv ?? [];
  if (new Set(aktiv).size !== aktiv.length) return "Doppelte Befehle.";
  for (const id of aktiv) {
    const t = s.threats.find((x) => x.id === id);
    if (!t || !t.alive || unitKey(t) !== "ujagdfregatte") return "Aktives Sonar haben nur U-Jagd-Fregatten.";
  }
  for (const [id, h] of Object.entries(b.bojen ?? {})) {
    const t = s.threats.find((x) => x.id === id);
    if (!t || !t.alive || unitKey(t) !== "aufklaerer") return "Bojenfelder legt nur der Seefernaufklärer.";
    if (!t.active) return "Der Seefernaufklärer ist noch nicht in der Luft.";
    if (bojenRest(s, id) <= 0) return "Der Seefernaufklärer hat keine Bojen mehr.";
    if (!inBounds(s.map, h) || !isWater(s.map, h)) return "Bojen nur ins Wasser.";
    if (dist(t.pos, h) > PARTIE.ujagd.bojenWeite) return `Bojenfeld höchstens ${PARTIE.ujagd.bojenWeite} Hex vom Seefernaufklärer.`;
  }
  return null;
}

/** Bojenfelder pflegen (vor der Auswertung eines Zugs): abgelaufene verstummen, neue werden abgeworfen und hören schon
 *  in diesem Zug. Ändert `s`. */
export function bojenPflege(s: GameState, b: UjagdBefehle | null, zug: number): void {
  for (const t of s.threats) if (istBojenfeld(t) && t.active && zug > bojenBis(t)) t.active = false;
  for (const [id, h] of Object.entries(b?.bojen ?? {})) {
    const air = s.threats.find((x) => x.id === id);
    if (!air) continue;
    const feld: Threat = { id: `${BOJEN}${id}-${zug}`, type: "peilstation", variant: "horchkette", side: air.side, pos: { c: h.c, r: h.r }, alive: true, ammo: 0, active: true, dir: 1, row: h.r, hexes: [{ c: h.c, r: h.r }] };
    s.threats.push(feld);
  }
}

/** Frist abgelaufen (U-Boot): gleiche Tiefe, keine Bewegung, keine einmaligen Maßnahmen. Reicht die Batterie nicht,
 *  schnorchelt es auf Sehrohrtiefe oder taucht auf (sonst wäre der Befehl ungültig). */
export function haltungHaltenUBoot(s: GameState, R: Rules): Orders {
  const last = s.log[s.log.length - 1]?.orders;
  const base: Orders = { ...(last ?? defaultOrders()), path: [], speed: "schleich", emission: "still", fightFire: false, gunTarget: null, heli: false, torpedoTarget: null, snorkel: false, repair: false, waffe: null, jam: false, datenlink: false };
  const tries: Orders[] = [
    base,
    { ...base, depth: "sehrohr", snorkel: true },
    { ...base, depth: "aufgetaucht", emission: "begrenzt" },
  ];
  for (const t of tries) {
    const o = fitOrders(s, t);
    if (!validateOrders(s, o, R)) return o;
  }
  return fitOrders(s, tries[tries.length - 1] as Orders);
}
