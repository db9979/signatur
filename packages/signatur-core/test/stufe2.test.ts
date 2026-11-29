import { test } from "node:test";
import assert from "node:assert/strict";
import type { ContactRecord, GameState, Orders, Threat } from "../src/index.ts";
import {
  RULES,
  allowedSpeeds,
  applyEquipment,
  buildDebrief,
  defaultOrders,
  dist,
  envAt,
  equipCost,
  exposure,
  fisherReport,
  gunTargets,
  makeEnvPlan,
  makeRng,
  newGame,
  newShip,
  resolveTurn,
  rollMines,
  same,
  sensorRange,
  signatures,
  terrain,
  torpedoChance,
  validateEquipment,
} from "../src/index.ts";

const TAG = { night: false, weather: "klar" } as const;
const game = (seed: string, d: GameState["difficulty"] = "normal") => newGame({ seed, difficulty: d, shipClass: "korvette" });

test("Ausrüstung: 10 Punkte, jede einmal, Wirkung auf Signaturen und Vorräte", () => {
  assert.equal(validateEquipment(["ram", "abgas", "entkopplung"], RULES), null);
  assert.equal(equipCost(["ram", "abgas", "entkopplung", "tkPlus"], RULES), 10);
  assert.ok(validateEquipment(["ram", "abgas", "entkopplung", "entmag"], RULES), "11 Punkte sind zu viel");
  assert.ok(validateEquipment(["ram", "ram"], RULES), "doppelt");
  const s0 = game("Ausruestung");
  const s = applyEquipment(s0, ["ram", "abgas", "flaPlus", "tkPlus"], RULES);
  assert.equal(s0.ship.equipment.length, 0, "Eingabe unverändert");
  assert.equal(s.ship.flaFk, RULES.classes.korvette.flaFk + 4);
  assert.equal(s.ship.decoys, RULES.classes.korvette.decoys + 3);
  const o = { ...defaultOrders(), speed: "marsch" as const };
  const plain = signatures(s0.ship, o, TAG, RULES);
  const eq = signatures(s.ship, o, TAG, RULES);
  assert.equal(eq.radar, plain.radar - 1);
  assert.equal(eq.ir, plain.ir - 1);
  assert.equal(eq.akustik, plain.akustik);
  assert.throws(() => applyEquipment(resolveTurn(s, defaultOrders()), ["ram"], RULES), "nur vor dem Auslaufen");
});

test("Ausrüstung schaltet Maßnahmen frei: Entmagnetisierung, Störsender, Hubschrauber", () => {
  const s0 = game("Frei");
  assert.throws(() => resolveTurn(s0, { ...defaultOrders(), degauss: true }));
  assert.throws(() => resolveTurn(s0, { ...defaultOrders(), jam: true }));
  assert.throws(() => resolveTurn(s0, { ...defaultOrders(), heli: true }));
  const s = applyEquipment(s0, ["entmag", "stoer", "heli"], RULES);
  const o: Orders = { ...defaultOrders(), degauss: true, jam: true, heli: true };
  assert.equal(signatures(s.ship, o, TAG, RULES).magnetik, RULES.classes.korvette.magnetik - 2);
  assert.equal(signatures(s.ship, o, TAG, RULES).abstrahlung, RULES.equipment.jam.abstrahlung);
  const s1 = resolveTurn(s, o);
  assert.ok(s1.ship.heliUsed);
  assert.ok(s1.messages.some((m) => m.turn === 1 && m.text.startsWith("Bordhubschrauber")));
  assert.throws(() => resolveTurn(s1, { ...defaultOrders(), heli: true }), "nur einmal je Fahrt");
});

test("Schlepptäuschkörper verbessert das Ausweichen gegen Torpedos", () => {
  assert.equal(torpedoChance(false, false, RULES), 0);
  assert.equal(torpedoChance(true, false, RULES), RULES.defense.torpedoEvade);
  assert.ok(Math.abs(torpedoChance(true, true, RULES) - (RULES.defense.torpedoEvade + RULES.equipment.towedDecoy)) < 1e-9);
});

test("Lagebrief: Leicht richtig, Normal eine, Schwer zwei falsche Angaben (fehlt oder zu viel)", () => {
  for (let i = 0; i < 40; i++) {
    const leicht = game(`brief-${i}`, "leicht");
    const normal = game(`brief-${i}`, "normal");
    const schwer = game(`brief-${i}`, "schwer");
    assert.equal(leicht.briefErrors.length, 0);
    assert.equal(normal.briefErrors.length, 1);
    assert.equal(schwer.briefErrors.length, 2);
    for (const s of [normal, schwer]) {
      for (const e of s.briefErrors) {
        if (e.kind === "fehlt") assert.ok(s.threats.some((t) => t.id === e.threatId), "fehlende Angabe gehört zu einer echten Bedrohung");
        else assert.equal(e.threatId, null);
      }
    }
    // Leicht: jede Bedrohung (außer dem Aufklärer) hat eine Marke in der Nähe
    for (const t of leicht.threats) {
      if (t.type === "aufklaerer") continue;
      assert.ok(leicht.marks.some((m) => m.kind === t.type && dist(m.pos, t.pos) <= 2), `${t.type} fehlt im Lagebrief`);
    }
  }
  const kinds = new Set<string>();
  for (let i = 0; i < 60; i++) for (const e of game(`art-${i}`, "schwer").briefErrors) kinds.add(e.kind);
  assert.deepEqual([...kinds].sort(), ["fehlt", "zuviel"]);
});

test("Wetter: höchstens zwei Wechsel, Vorhersage im Lagebrief, Wirkung nach Abschnitt 4", () => {
  const counts = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const plan = makeEnvPlan(makeRng(`wetter-${i}`), RULES);
    assert.ok(plan.length >= 1 && plan.length <= 3);
    counts.add(plan.length - 1);
    assert.equal(plan[0]?.from, 1);
    for (let k = 1; k < plan.length; k++) assert.ok((plan[k]?.from ?? 0) > (plan[k - 1]?.from ?? 0));
  }
  assert.deepEqual([...counts].sort(), [0, 1, 2]);
  const s = game("Vorhersage");
  assert.ok(s.forecast.length >= 2 && s.forecast[0]?.startsWith("Beim Auslaufen"));
  assert.deepEqual(envAt(s.envPlan, 1), { night: s.night, weather: s.weather });
  const ship = newShip("korvette", { c: 4, r: 12 }, RULES);
  const o = defaultOrders();
  const klar = signatures(ship, o, TAG, RULES);
  const dunst = signatures(ship, o, { night: false, weather: "dunst" }, RULES);
  const see = signatures(ship, o, { night: false, weather: "seegang" }, RULES);
  assert.equal(dunst.sicht, klar.sicht - 1);
  assert.equal(dunst.ir, klar.ir - 1);
  assert.equal(see.radar, klar.radar - 1);
  assert.equal(see.akustik, klar.akustik - 1);
  assert.deepEqual(allowedSpeeds(ship, RULES, { night: false, weather: "seegang" }), ["schleich", "marsch"]);
  assert.equal(sensorRange("kuestenradar", { night: false, weather: "ducting" }, RULES), RULES.sensors.kuestenradar.range + 2);
  assert.equal(sensorRange("uboot", { night: false, weather: "ducting" }, RULES), RULES.sensors.uboot.range);
});

test("Wetterwechsel wird gemeldet und gilt ab dem angekündigten Zug", () => {
  for (let i = 0; i < 80; i++) {
    let s = game(`wechsel-${i}`, "leicht");
    const change = s.envPlan[1];
    if (!change) continue;
    while (s.status === "laufend" && s.turn < change.from) s = resolveTurn(s, { ...defaultOrders(), emission: "still", speed: "schleich" });
    if (s.status !== "laufend") continue;
    assert.equal(s.night, change.night);
    assert.equal(s.weather, change.weather);
    assert.ok(s.messages.some((m) => m.turn === change.from - 1 && m.level === "vorsicht" && /Wetterwechsel|Nacht|Tag/.test(m.text)));
    assert.deepEqual(s.log[s.log.length - 1]?.env, envAt(s.envPlan, change.from - 1));
    return;
  }
  assert.fail("kein Wetterwechsel gefunden");
});

test("Schnellboot: Sicht und Radar 3 Hex, Flugkörper kurz 4 Hex, patrouilliert", () => {
  assert.deepEqual(RULES.sensors.schnellboot.sigs, ["sicht", "radar"]);
  assert.equal(RULES.sensors.schnellboot.range, 3);
  assert.equal(RULES.fastBoat.range, 4);
  let moved = false;
  for (let i = 0; i < 20 && !moved; i++) {
    const s = game(`sboot-${i}`, "leicht");
    const boat = s.threats.find((t) => t.type === "schnellboot") as Threat;
    assert.ok(boat, "Leicht hat immer ein Schnellboot");
    assert.notEqual(terrain(s.map, boat.pos), "land");
    const s1 = resolveTurn(s, { ...defaultOrders(), emission: "still" });
    const b1 = s1.threats.find((t) => t.id === boat.id) as Threat;
    assert.notEqual(terrain(s1.map, b1.pos), "land");
    moved = !same(b1.pos, boat.pos);
  }
  assert.ok(moved, "Schnellboot bewegt sich");
});

test("Bordgeschütz: nur auf eigene Sichtung in Reichweite, verrät den Ort (Sicht +3)", () => {
  const s0 = game("Geschuetz", "leicht");
  const boat = s0.threats.find((t) => t.type === "schnellboot") as Threat;
  const s: GameState = structuredClone(s0);
  // Schnellboot direkt neben das Schiff legen und als eigene Sichtung melden
  const near = { c: s.ship.pos.c, r: s.ship.pos.r - 2 };
  s.threats = s.threats.map((t) => (t.id === boat.id ? { ...t, pos: near } : t));
  s.marks.push({ id: "sicht-test", kind: "schnellboot", label: "Schnellboot", pos: near, source: "sicht", turn: 0, threatId: boat.id });
  assert.equal(gunTargets(s, RULES).length, 1);
  const o: Orders = { ...defaultOrders(), gunTarget: "sicht-test" };
  assert.equal(signatures(s.ship, o, TAG, RULES).sicht, Math.min(6, RULES.classes.korvette.sicht + RULES.gun.sicht));
  let hits = 0;
  for (let i = 0; i < 40; i++) {
    const t = resolveTurn({ ...s, rng: i * 7919 }, o);
    assert.ok(t.log[0]?.attacks.some((a) => a.kind === "geschuetz"));
    if (!t.threats.find((x) => x.id === boat.id)?.alive) hits++;
  }
  assert.ok(hits > 15 && hits < 40, `Trefferzahl ${hits}`);
  assert.throws(() => resolveTurn(s0, { ...defaultOrders(), gunTarget: "gibt-es-nicht" }));
});

test("Küstenfischer: sieht 2 Hex, meldet immer, 30 % Fehlmeldung ±2 Hex", () => {
  assert.deepEqual(RULES.sensors.fischer.sigs, ["sicht"]);
  assert.equal(RULES.sensors.fischer.range, 2);
  const s = game("Fischer");
  let wrong = 0;
  const n = 2000;
  const rng = makeRng("fischer-meldungen");
  for (let i = 0; i < n; i++) {
    const c: ContactRecord = { turn: 1, threatId: "fischer-1", type: "fischer" as const, side: "kueste", sig: "sicht" as const, value: 3, dist: 1, need: 7, prob: 0.58, roll: 9, hit: true, aspect: null, causes: [] };
    fisherReport(rng, s, c, RULES);
    assert.ok(c.reported);
    const d = dist(c.reported, s.ship.pos);
    if (c.falseReport) {
      wrong++;
      assert.ok(d >= 1 && d <= 2);
    } else assert.equal(d, 0);
  }
  assert.ok(Math.abs(wrong / n - 0.3) < 0.04, `Fehlmeldungen ${wrong / n}`);
  const fisher: Threat = { id: "f", type: "fischer", side: "kueste", pos: { c: 4, r: 4 }, alive: true, ammo: 0, active: true, dir: 1, row: 4 };
  assert.equal(exposure(s.map, fisher, [{ c: 4, r: 7 }], TAG, RULES), null, "3 Hex sind zu weit");
});

test("Minenfeld im Flachwasser: verdeckt, Treffer bei 2W6 + max(Magnetik, Akustik) ≥ 9", () => {
  let found = false;
  for (let i = 0; i < 60 && !found; i++) {
    const s = game(`minen-${i}`, "schwer");
    const field = s.threats.find((t) => t.type === "minenfeld");
    if (!field) continue;
    found = true;
    assert.ok(field.hexes && field.hexes.length >= 1);
    for (const h of field.hexes ?? []) assert.equal(terrain(s.map, h), "flach");
    assert.ok(!s.sides.some((x) => x.id === field.side), "Minen haben keine Kette");
    const at = (field.hexes ?? [])[0] as { c: number; r: number };
    const loud = { ...signatures(s.ship, defaultOrders(), TAG, RULES), magnetik: 3, akustik: 5 };
    const rec = rollMines(makeRng("m"), s, [at], loud, RULES);
    assert.equal(rec.length, 1);
    assert.equal(rec[0]?.sig, "akustik");
    assert.equal(rec[0]?.need, RULES.mines.need - 5);
    assert.equal(rec[0]?.hit, (rec[0]?.roll ?? 0) >= (rec[0]?.need ?? 99));
    assert.equal(rollMines(makeRng("m"), s, [at, at], loud, RULES).length, 1, "ein Wurf je Feld und Zug");
    assert.equal(rollMines(makeRng("m"), s, [s.ship.pos], loud, RULES).length, 0);
  }
  assert.ok(found);
});

test("Störsender: Radarsensoren gestört, Kette −1, Abstrahlung 6", () => {
  const s = applyEquipment(game("Stoeren", "schwer"), ["stoer"], RULES);
  const radar = s.threats.find((t) => t.type === "kuestenradar") as Threat;
  const t: GameState = structuredClone(s);
  t.sides[0]!.chain = 2;
  t.threats = t.threats.map((x) => (x.id === radar.id ? { ...x, pos: { c: t.ship.pos.c, r: t.ship.pos.r - 1 } } : x));
  const r = resolveTurn(t, { ...defaultOrders(), jam: true });
  assert.ok(r.log[0]?.events.some((e) => e.startsWith("Störsender")));
  assert.ok(!r.log[0]?.contacts.some((c) => c.type === "kuestenradar"), "gestörtes Küstenradar würfelt nicht");
  assert.equal(r.log[0]?.sigs.abstrahlung, 6);
});

test("Nachbesprechung aus Gegnersicht: Zug für Zug, wahre Lage, Lagebrief-Fehler", () => {
  let s = applyEquipment(game("Gegnersicht", "schwer"), ["ram", "abgas", "entkopplung"], RULES);
  while (s.status === "laufend") s = resolveTurn(s, { ...defaultOrders(), speed: "schleich", emission: "frei" });
  const d = buildDebrief(s, RULES);
  assert.equal(d.timeline.length, s.log.length);
  for (const t of d.timeline) {
    assert.equal(t.sides.length, s.sides.length);
    for (const c of t.contacts) assert.ok(c.prob >= 0 && c.prob <= 1);
    for (const id of Object.keys(t.threatPos)) assert.ok(s.threats.some((x) => x.id === id));
  }
  assert.equal(d.truth.length, s.threats.length);
  assert.equal(d.truth.filter((x) => !x.inBrief).length, s.briefErrors.filter((e) => e.kind === "fehlt").length);
  assert.equal(d.phantoms.length, s.briefErrors.filter((e) => e.kind === "zuviel").length);
  assert.deepEqual(d.envPlan, s.envPlan);
});
