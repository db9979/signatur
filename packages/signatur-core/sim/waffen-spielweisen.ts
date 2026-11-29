// Waffen in der Simulation (REGELN 21, 11.6): eine Schicht über den Befehlen einer Spielweise. Nur Spielerwissen
// (Marken, Meldungen, Vorrat). „klug“: nur schießen, wenn es ein Glied bricht (Schütze mit Feuerlösung, Aufklärer bei
// Alarm, U-Boot in Torpedonähe, Mine am Engpass). „drauf“: alles, was in Reichweite ist (Draufgänger, Rennfahrer).
import type { GameState, Mark, Orders, Rules, WaffenArt } from "../src/index.ts";
import { dist, kpCost, subTorpedoTargets, terrain, trefferChance, validateOrders, waffenAn, waffenVorrat, waffenZiele } from "../src/index.ts";

const lastTurn = (s: GameState) => s.messages.filter((m) => m.turn === s.turn - 1);
const alarmed = (s: GameState) => lastTurn(s).some((m) => m.level === "gefahr" || m.event?.art === "funkspruch" || m.event?.art === "verfolgung");
const fireControl = (s: GameState) => lastTurn(s).some((m) => m.event?.art === "feuerleitung");

/** Befehl mit Waffe; Maßnahmen weichen, wenn die Kommandopunkte fehlen. null = nicht möglich. */
export function mitWaffe(s: GameState, base: Orders, R: Rules, art: WaffenArt, ziel: string | null): Orders | null {
  const o: Orders = { ...base, waffe: { art, ziel }, gunTarget: null, torpedoTarget: null };
  if (art === "fla") o.emission = "frei";
  const kp = R.classes[s.ship.cls].kp;
  for (const k of ["irSuppression", "degauss", "snorkel"] as const) if (kpCost(o, R) > kp) o[k] = false;
  return validateOrders(s, o, R) ? null : o;
}

function first(s: GameState, base: Orders, R: Rules, tries: [WaffenArt, Mark | null][]): Orders | null {
  for (const [art, m] of tries) {
    const o = mitWaffe(s, base, R, art, m?.id ?? null);
    if (o) return o;
  }
  return null;
}

/** Reichweite der Waffe des Ziels (wann es selbst schießen kann). */
function threatRange(m: Mark, R: Rules): number {
  if (m.variant === "zerstoerer") return R.units.zerstoerer.missileRange;
  if (m.variant === "ujagdfregatte") return R.units.ujagdfregatte.weaponRange;
  return R.fastBoat.range;
}

/** Klug: Waffe nur, wenn sie ein Glied bricht – sonst bleibt der Befehl der Spielweise. */
export function waffenKlug(s: GameState, base: Orders, R: Rules): Orders {
  const has = waffenAn(s.ship, R);
  if (!has.length || base.torpedoTarget) return base;
  const pos = s.ship.pos;
  const tries: [WaffenArt, Mark | null][] = [];
  // U-Boot in Torpedonähe: immer (ein Torpedotreffer ist fast das Ende)
  if (has.includes("ujagd")) for (const m of waffenZiele(s, "ujagd", R)) tries.push(["ujagd", m]);
  // Schütze in eigener Waffenreichweite bei Feuerleitung oder Alarm – das Bordgeschütz (leiser) hat Vorrang
  // (Sim 11.6: nicht auf Ziele, die meist abwehren – der Zerstörer kostet den Ort für 45 %)
  if (has.includes("seeziel") && !base.gunTarget && (fireControl(s) || alarmed(s)))
    for (const m of waffenZiele(s, "seeziel", R)) if (dist(m.pos, pos) <= threatRange(m, R) && m.variant !== "geleitzug" && trefferChance(s, "seeziel", m, R) >= 0.55) tries.push(["seeziel", m]);
  // Aufklärer nur bei Alarm, mit Reserve für die Abwehr – und nicht, wenn laut Lagebrief eine Funkpeilung freie
  // Abstrahlung über die ganze See hört (Sim 11.6: Sperrlinie sonst −5 Punkte)
  const funk = s.theater === "offen" || s.brief.some((t) => /Funkpeil/.test(t)); // offene See: Funkpeilung gehört zum Gegnerkatalog (15.8)
  if (has.includes("fla") && !funk && alarmed(s) && s.ship.flaFk - R.waffen.fla.missiles >= 2) for (const m of waffenZiele(s, "fla", R)) tries.push(["fla", m]);
  // Mine: am Engpass des Nebenziels oder an einer Engstelle mit Verfolger in der Nähe
  if (has.includes("mine") && waffenVorrat(s.ship, "mine", R) > 0) {
    const sperre = (s.ereignisse ?? []).find((e) => e.bekannt && e.nebenziel === "sperren" && e.ziel && dist(e.ziel, pos) <= 1);
    const chaser = s.marks.some((m) => m.threatId && m.turn >= s.turn - 1 && m.kind === "schnellboot" && dist(m.pos, pos) <= 4);
    if (sperre || (terrain(s.map, pos) === "eng" && chaser)) tries.push(["mine", null]);
  }
  return first(s, base, R, tries) ?? base;
}

/** Draufgänger: jede Waffe auf jedes Ziel in Reichweite (U-Boot: Torpedo auf alles, Minen wo immer möglich). */
export function waffenDrauf(s: GameState, base: Orders, R: Rules): Orders {
  const has = waffenAn(s.ship, R);
  const tries: [WaffenArt, Mark | null][] = [];
  for (const art of ["ujagd", "seeziel", "fla"] as WaffenArt[]) if (has.includes(art)) for (const m of waffenZiele(s, art, R)) tries.push([art, m]);
  if (has.includes("mine")) tries.push(["mine", null]);
  const o = first(s, base, R, tries);
  if (o) return o;
  if (s.ship.cls === "uboot" && (s.ship.torpedoes ?? 0) > 0 && !base.torpedoTarget) {
    const t = subTorpedoTargets(s, R)[0];
    if (t) {
      const x: Orders = { ...base, torpedoTarget: t.id, snorkel: false };
      if (!validateOrders(s, x, R)) return x;
    }
  }
  return base;
}
