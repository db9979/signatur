// Gemeinsam gegen die KI (VORLAGE-MEHRSPIELER 5, REGELN 22): die eine Küste gegen zwei Schiffe. Die KI entscheidet
// einmal je Zug über ein gemeinsames Gegnerlagebild (je Seite die „heißere“ Kette der beiden Fahrten), danach werden
// dieselben Befehle für das zweite Schiff wiederholt (Einheiten stehen schon). Dazu der automatische Zug eines säumigen
// Partners („die KI entscheidet“) und der Fla-Schirm. Reine Funktionen.
import type { Hex } from "./hex.ts";
import { dist, key } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { exitDistances } from "./map.ts";
import { allowedSpeeds, defaultOrders } from "./ship.ts";
import { movePaths, validateOrders } from "./game.ts";
import { fitOrders } from "./events.ts";
import { objectiveHexes } from "./mission.ts";
import type { EnemyController, EnemyOrders, EnemySideView } from "./enemy.ts";
import { enemyView } from "./enemy.ts";
import { enemyAI } from "./enemy-ai.ts";
import { haltungHalten } from "./partie.ts";
import type { GameState, Orders, Speed } from "./types.ts";

function letzteOrtung(x: { fixes?: { turn: number }[] }): number {
  const f = x.fixes ?? [];
  return f.length ? (f[f.length - 1] as { turn: number }).turn : -1;
}

/** Ist Seite a „heißer“ als b (höhere Kette, bei Gleichstand frischere Ortung)? */
function heisser(a: EnemySideView, b: EnemySideView): boolean {
  return a.chain > b.chain || (a.chain === b.chain && letzteOrtung(a) > letzteOrtung(b));
}

/** KI für beide Schiffe: sieht je Seite die heißere Kette (aus der eigenen Fahrt dieses Zugs oder der anderen vom
 *  Vorzug) und die Kontakte beider Fahrten. `merke` bekommt die Befehle für die Wiederholung. Nie die wahre Lage. */
export function gemeinsamerGegner(andere: GameState[], merke: (eo: EnemyOrders) => void): EnemyController {
  return (v, rng, R) => {
    const fremd = andere.map((s) => ({ view: enemyView(s, R), cls: s.ship.cls }));
    let hot = { chain: -1, cls: v.targetClass };
    const sides = v.sides.map((sd) => {
      let best = sd;
      for (const f of fremd) {
        const x = f.view.sides.find((y) => y.id === sd.id);
        if (x && heisser(x, best)) best = x;
      }
      return best;
    });
    for (const sd of v.sides) if (sd.chain > hot.chain) hot = { chain: sd.chain, cls: v.targetClass };
    for (const f of fremd) for (const sd of f.view.sides) if (sd.chain > hot.chain) hot = { chain: sd.chain, cls: f.cls };
    const contacts = [...v.contacts, ...fremd.flatMap((f) => f.view.contacts)];
    const eo = enemyAI({ ...v, sides, contacts, targetClass: hot.cls }, rng, R);
    merke(eo);
    return eo;
  };
}

/** Zweites Schiff im selben Zug: die Einheiten haben sich schon bewegt, Sensor- und Feuerbefehle bleiben. */
export function wiederholung(eo: EnemyOrders | null): EnemyController {
  return () => ({ moves: {}, activeSonar: [...(eo?.activeSonar ?? [])], holdFire: [...(eo?.holdFire ?? [])], sensorsOff: [...(eo?.sensorsOff ?? [])], notes: {} });
}

/** Säumiger Partner: die KI fährt sein Schiff leise zum Ziel (Schleich- bzw. Marschfahrt, Abstrahlung still; U-Boot auf
 *  Sehrohrtiefe, schnorchelt bei schwacher Batterie). Kein Feuer, keine einmaligen Maßnahmen, kein Datenlink. */
export function partnerKI(s: GameState, R: Rules): Orders {
  const sub = s.ship.cls === "uboot";
  const speeds = allowedSpeeds(s.ship, R);
  const speed: Speed = !sub && speeds.includes("marsch") ? "marsch" : "schleich";
  const weak = sub && (s.ship.battery ?? 0) <= 4;
  const depth = sub ? (weak || s.ship.depth === "aufgetaucht" ? "sehrohr" : (s.ship.depth ?? "sehrohr")) : undefined;
  const base: Orders = { ...defaultOrders(), speed, emission: "still", path: [], ...(sub ? { depth, snorkel: weak && s.ship.depth === "sehrohr" } : {}) };
  const wait = Boolean(s.escort && s.objective?.shipArrived);
  const goals = objectiveHexes(s);
  if (!wait && goals.length) {
    const north = goals.every((g) => g.r === 0);
    const ed = north ? exitDistances(s.map) : null;
    const far = (h: Hex) => (ed ? (ed.get(key(h)) ?? 99) : Math.min(...goals.map((g) => dist(g, h))));
    const best = [...movePaths(s, speed, R, depth).values()].sort((a, b) => far(a[a.length - 1] as Hex) - far(b[b.length - 1] as Hex) || a.length - b.length)[0];
    if (best && far(best[best.length - 1] as Hex) < far(s.ship.pos)) {
      const o = fitOrders(s, { ...base, path: best });
      if (!validateOrders(s, o, R)) return o;
    }
  }
  const o = fitOrders(s, base);
  return validateOrders(s, o, R) ? haltungHalten(s, R) : o;
}

/** Fla-Schirm möglich? Beide Schiffe laufen und liegen am Ende ihrer Wege höchstens `weite` Hex auseinander. */
export function schirmAbstand(geleit: GameState, partner: GameState, og: Orders, op: Orders): number {
  const end = (s: GameState, o: Orders) => (o.path.length ? (o.path[o.path.length - 1] as Hex) : s.ship.pos);
  return dist(end(geleit, og), end(partner, op));
}
