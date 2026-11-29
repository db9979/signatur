import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Orders, Threat } from "../src/index.ts";
import {
  RULES,
  applyEquipment,
  batteryAfter,
  defaultOrders,
  envOf,
  movePaths,
  neighbors,
  newGame,
  passiveEnemy,
  resolveTurn,
  rollUnit,
  signatureParts,
  subEvadeChance,
  terrain,
  validateOrders,
  isWater,
} from "../src/index.ts";

const sub = (seed = "U1", theater: "fjord" | "sund" | "offen" = "fjord") => newGame({ seed, difficulty: "normal", shipClass: "uboot", theater, ...(theater === "offen" ? { mission: "sperrlinie" as const } : {}) });
const o = (x: Partial<Orders>): Orders => ({ ...defaultOrders(), emission: "still", ...x });

test("U-Boot: Signaturen nach Tiefe (tief: Radar, Sicht, IR nicht erfassbar)", () => {
  const s = sub();
  const env = { night: false, weather: "klar" as const };
  const up = signatureParts(s.ship, o({ depth: "aufgetaucht", speed: "marsch", emission: "frei" }), env, RULES);
  const peri = signatureParts(s.ship, o({ depth: "sehrohr", speed: "marsch" }), env, RULES);
  const deep = signatureParts(s.ship, o({ depth: "tief", speed: "marsch" }), env, RULES);
  assert.equal(up.radar.value, 4);
  assert.equal(up.akustik.value, 4);
  assert.equal(up.abstrahlung.value, RULES.emission.frei.abstrahlung);
  assert.equal(peri.radar.value, 1);
  assert.equal(peri.sicht.value, 1);
  assert.equal(deep.radar.value, 0);
  assert.equal(deep.sicht.value, 0);
  assert.equal(deep.ir.value, 0);
  assert.equal(deep.abstrahlung.value, 0);
  assert.equal(deep.akustik.value, RULES.sub.depths.tief.akustik);
  const snork = signatureParts(s.ship, o({ depth: "sehrohr", speed: "schleich", snorkel: true }), env, RULES);
  assert.equal(snork.akustik.value, RULES.sub.depths.sehrohr.akustik - 1 + RULES.sub.snorkel.akustik);
  assert.equal(snork.radar.value, 1 + RULES.sub.snorkel.radar);
});

test("U-Boot: Tiefenwechsel kostet Bewegung, Flachwasser verbietet Tief, getaucht immer still", () => {
  const s = sub();
  assert.equal(s.ship.depth, "sehrohr");
  const far = Math.max(...[...movePaths(s, "marsch", RULES, "sehrohr").values()].map((p) => p.length));
  const deepMax = Math.max(0, ...[...movePaths(s, "marsch", RULES, "tief").values()].map((p) => p.length));
  assert.equal(far, 2);
  assert.ok(deepMax <= 1);
  assert.ok(validateOrders(s, o({ depth: "aufgetaucht", speed: "marsch", path: [] })) === null);
  assert.match(validateOrders(s, o({ depth: "sehrohr", emission: "frei" })) ?? "", /still/);
  const flach = neighbors(s.ship.pos).find((h) => terrain(s.map, h) === "flach");
  if (flach) assert.match(validateOrders(s, o({ depth: "tief", speed: "aeusserste", path: [flach] })) ?? "", /Flachwasser|flach/);
});

test("U-Boot: Batterie – Verbrauch getaucht, Laden aufgetaucht und schnorchelnd, leer = auftauchen", () => {
  const s = sub();
  const ship = { ...s.ship, battery: 10 };
  assert.equal(batteryAfter(ship, o({ depth: "tief", speed: "marsch", path: [s.ship.pos] }), RULES), 8);
  assert.equal(batteryAfter(ship, o({ depth: "tief", speed: "aeusserste", path: [s.ship.pos] }), RULES), 6);
  assert.equal(batteryAfter(ship, o({ depth: "sehrohr", speed: "schleich", path: [] }), RULES), 9);
  assert.equal(batteryAfter(ship, o({ depth: "sehrohr", speed: "schleich", snorkel: true, path: [] }), RULES), 15);
  assert.equal(batteryAfter(ship, o({ depth: "aufgetaucht", speed: "marsch", path: [] }), RULES), 16);
  const empty: GameState = { ...structuredClone(s), ship: { ...s.ship, battery: 0 } };
  assert.match(validateOrders(empty, o({ depth: "sehrohr", speed: "schleich" })) ?? "", /Batterie leer/);
  assert.equal(validateOrders(empty, o({ depth: "sehrohr", speed: "schleich", snorkel: true })), null);
  assert.equal(validateOrders(empty, o({ depth: "aufgetaucht", speed: "schleich" })), null);
});

test("U-Boot-Ausrüstung: eigene Liste, Zusatzbatterie, Torpedos, Geräuschtäuschkörper", () => {
  const s = applyEquipment(sub(), ["ubBatterie", "ubTorpedo", "ubGtk", "ubAnechoic"], RULES);
  assert.equal(s.ship.batteryMax, RULES.sub.battery + RULES.sub.batteryPlus);
  assert.equal(s.ship.torpedoes, RULES.sub.torpedoes + RULES.sub.torpedoPlus);
  assert.equal(s.ship.noiseDecoys, RULES.sub.gtkPlus);
  assert.throws(() => applyEquipment(sub(), ["ram"], RULES), /Unbekannte/);
  const env = envOf(s);
  assert.equal(signatureParts(s.ship, o({ depth: "tief", speed: "marsch" }), env, RULES).akustik.value, RULES.sub.depths.tief.akustik - 1);
});

test("Sprungschicht: Passivsonar der Fregatte −2, Aktivsonar nach Tiefe", () => {
  const s = sub();
  const t: Threat = { id: "f", type: "schnellboot", variant: "ujagdfregatte", side: "kueste", pos: s.ship.pos, alive: true, ammo: 1, active: true, dir: 1, row: 0 };
  const near = neighbors(s.ship.pos).find((h) => isWater(s.map, h))!;
  t.pos = near;
  const parts = signatureParts(s.ship, o({ depth: "tief", speed: "marsch" }), envOf(s), RULES);
  const ctx = { env: envOf(s), sub: true, depth: "tief" as const, layer: true, open: false, cover: null, jammed: false, emission: "still" as const };
  const tg = [{ kind: "schiff" as const, parts, heading: 0, hexes: [s.ship.pos] }];
  const below = rollUnit({ state: 1 }, s.map, t, tg, 1, 8, RULES, ctx)!;
  const above = rollUnit({ state: 1 }, s.map, t, tg, 1, 8, RULES, { ...ctx, layer: false })!;
  assert.equal(below.value, Math.max(1, above.value + RULES.sub.layerAkustik));
  const peri = signatureParts(s.ship, o({ depth: "sehrohr", speed: "marsch" }), envOf(s), RULES);
  const act = rollUnit({ state: 1 }, s.map, { ...t, activeSonar: true }, [{ ...tg[0]!, parts: peri }], 1, 8, RULES, { ...ctx, depth: "sehrohr" })!;
  assert.equal(act.channel, "Aktivsonar");
  assert.equal(act.value, RULES.activeSonar.sehrohr);
  assert.ok(RULES.activeSonar.unterSchicht < RULES.activeSonar.tief && RULES.activeSonar.tief < RULES.activeSonar.sehrohr);
  assert.ok(subEvadeChance(true, true, true, RULES) <= RULES.sub.evade.max);
});

test("U-Boot: Radar und Sicht finden das tief getauchte Boot nie", () => {
  const s = sub();
  const parts = signatureParts(s.ship, o({ depth: "tief", speed: "marsch" }), envOf(s), RULES);
  const radar: Threat = { id: "r", type: "kuestenradar", side: "kueste", pos: s.ship.pos, alive: true, ammo: 0, active: true, dir: 1, row: 0 };
  const ctx = { env: envOf(s), sub: true, depth: "tief" as const, layer: false, open: false, cover: null, jammed: false, emission: "still" as const };
  assert.equal(rollUnit({ state: 3 }, s.map, radar, [{ kind: "schiff", parts, heading: 0, hexes: [s.ship.pos] }], 1, 2, RULES, ctx), null);
});

test("U-Boot: eigener Torpedo trifft den Geleitzug und verrät den Ort", () => {
  let s = newGame({ seed: "T7", difficulty: "normal", shipClass: "uboot", mission: "abfangen", theater: "kueste" });
  const convoy = s.threats.find((t) => t.variant === "geleitzug")!;
  const near = neighbors(convoy.pos).find((h) => isWater(s.map, h))!;
  s.ship.pos = near;
  s.marks.push({ id: "z", kind: "schnellboot", variant: "geleitzug", label: "Geleitzug", pos: convoy.pos, source: "sonar", turn: s.turn - 1, threatId: convoy.id });
  for (const t of s.threats) if (t !== convoy) t.alive = false;
  let hit = false;
  for (let k = 0; k < 20 && !hit; k++) {
    const g = resolveTurn({ ...structuredClone(s), rng: k * 7919 }, o({ depth: "sehrohr", speed: "schleich", torpedoTarget: "z" }), RULES, passiveEnemy);
    if (g.objective?.convoyHit) {
      hit = true;
      assert.equal(g.ship.torpedoes, RULES.sub.torpedoes - 1);
      assert.ok((g.sides.find((x) => x.id === "kueste")?.maxChain ?? 0) >= 2, "Abschuss verrät den Ort");
      assert.ok(g.log[0]!.sigs.akustik >= RULES.sub.depths.sehrohr.akustik - 1 + RULES.sub.torpedo.akustik - 1);
    }
  }
  assert.ok(hit);
  s = { ...s, ship: { ...s.ship, torpedoes: 0 } };
  assert.match(validateOrders(s, o({ depth: "sehrohr", torpedoTarget: "z" })) ?? "", /Torpedo/);
});

test("Offene See: Regenschauer und Handelsschiff-Schatten senken die Erkennbarkeit, Satellit nur beim Überflug", () => {
  const s = sub("O1", "offen");
  assert.ok(s.cover);
  const sat = s.threats.find((t) => t.variant === "satellit");
  assert.ok(sat?.passes?.length);
  assert.ok(s.brief.some((l) => l.includes("Satellitenüberflüge")));
  let g = structuredClone(s);
  for (const t of g.threats) if (t.variant !== "satellit") t.alive = false;
  for (let i = 0; i < 6 && g.status === "laufend"; i++) {
    const turn = g.turn;
    g = resolveTurn(g, o({ depth: "tief", speed: "schleich" }), RULES, passiveEnemy);
    const onPass = sat!.passes!.some((p) => p.turn === turn);
    if (!onPass) assert.ok(!g.log[g.log.length - 1]!.contacts.some((c) => c.threatId === sat!.id));
  }
  assert.notDeepEqual(g.cover?.fronts.map((f) => f.center), s.cover!.fronts.map((f) => f.center), "Schauer ziehen");
});
