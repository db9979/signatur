import { test } from "node:test";
import assert from "node:assert/strict";
import type { EnemyController, GameState, MissionKey, Orders, ShipClass, TheaterKey } from "../src/index.ts";
import {
  RULES,
  THEATER_KEYS,
  computeTurns,
  defaultOrders,
  enemyView,
  exitDistances,
  hexAt,
  key,
  mapSize,
  missionAllowed,
  newGame,
  objectiveTargets,
  passiveEnemy,
  pixel,
  resolveTurn,
  terrain,
  validateScenario,
  neighbors,
  isWater,
  same,
  movePaths,
} from "../src/index.ts";

const quiet = (s: GameState): GameState => {
  const c = structuredClone(s);
  for (const t of c.threats) t.alive = false;
  return c;
};

test("Kartengröße je Schauplatz, Mission und Schiff; Größe steht in der Karte", () => {
  assert.deepEqual(mapSize("sund", "durchbruch", "korvette", RULES), { cols: 9, rows: 13 });
  assert.deepEqual(mapSize("sund", "geleit", "fregatte", RULES), { cols: 11, rows: 15 });
  assert.deepEqual(mapSize("fjord", "durchbruch", "korvette", RULES), { cols: 11, rows: 15 });
  assert.deepEqual(mapSize("fjord", "durchbruch", "uboot", RULES), { cols: 13, rows: 17 });
  assert.deepEqual(mapSize("sund", "durchbruch", "uboot", RULES), { cols: 11, rows: 15 });
  assert.deepEqual(mapSize("offen", "treffpunkt", "korvette", RULES), { cols: 13, rows: 17 });
  const s = newGame({ seed: "g", difficulty: "normal", shipClass: "uboot", theater: "fjord" });
  assert.equal(s.map.cols, 13);
  assert.equal(s.map.rows, 17);
  assert.equal(s.map.cells.length, 13 * 17);
});

test("Alle erlaubten Kombinationen: gültig, deterministisch, Zugzahl passt zum Weg", () => {
  for (const th of THEATER_KEYS)
    for (const cls of ["korvette", "fregatte", "uboot"] as ShipClass[])
      for (const mi of RULES.missionsAt[th] as MissionKey[]) {
        if (!missionAllowed(cls, th, mi, RULES)) continue;
        for (let i = 0; i < 4; i++) {
          const opts = { seed: `v${i}`, difficulty: "normal" as const, shipClass: cls, mission: mi, theater: th };
          const s = newGame(opts);
          assert.deepEqual(validateScenario(s, RULES), [], `${th}/${cls}/${mi}/${i}`);
          assert.deepEqual(newGame(opts), s);
          assert.equal(s.theater, th);
          assert.equal(s.mission, mi);
          assert.ok((s.turns ?? 0) >= RULES.turnRule.min && (s.turns ?? 0) <= RULES.turnRule.max + 5);
          const exit = exitDistances(s.map).get(key(s.map.start)) ?? 0;
          if (mi === "durchbruch" && !(th === "sund" && cls !== "uboot")) {
            const share = exit / (2 * (s.turns as number));
            assert.ok(share >= 0.5 && share <= 0.8, `${th}/${cls}: Anteil ${share.toFixed(2)}`);
          }
        }
      }
  assert.throws(() => newGame({ seed: "x", difficulty: "normal", shipClass: "uboot", mission: "geleit", theater: "sund" }));
  assert.throws(() => newGame({ seed: "x", difficulty: "normal", shipClass: "korvette", mission: "abfangen", theater: "sund" }));
});

test("Sund-Durchbruch mit Korvette/Fregatte bleibt wie Stufe 2 (12 Züge, 9 × 13)", () => {
  const s = newGame({ seed: "Bake-1", difficulty: "normal", shipClass: "korvette" });
  assert.equal(s.turns, 12);
  assert.equal(s.mission, "durchbruch");
  assert.equal(s.map.cols * s.map.rows, 9 * 13);
  assert.equal(computeTurns(s.map, "sund", { ...(s.objective ?? { mission: "durchbruch" }), mission: "durchbruch" } as never, RULES), 12);
});

test("Lauschposten: drei stille Züge im Zielfeld, dann zurück zum Südrand", () => {
  let s = quiet(newGame({ seed: "L1", difficulty: "normal", shipClass: "korvette", mission: "lauschposten", theater: "fjord" }));
  const target = s.objective?.target;
  assert.ok(target);
  s.ship.pos = target;
  s.ship.track.push(target);
  const still: Orders = { ...defaultOrders(), emission: "still", speed: "schleich" };
  s = resolveTurn(s, { ...still, emission: "begrenzt" }, RULES, passiveEnemy);
  assert.equal(s.objective?.quiet, 0, "Abstrahlung nicht still zählt nicht");
  for (let i = 0; i < 3; i++) s = resolveTurn(s, still, RULES, passiveEnemy);
  assert.equal(s.objective?.phase, "zurueck");
  assert.equal(objectiveTargets(s)[0]?.label, "Rückkehr Süd");
  // kurz vor den Südrand setzen und hinfahren
  const south = s.map.cells.findIndex((c, i) => c !== "land" && Math.floor(i / s.map.cols) === s.map.rows - 2 && isWater(s.map, { c: i % s.map.cols, r: s.map.rows - 1 }));
  const from = { c: south % s.map.cols, r: s.map.rows - 2 };
  s.ship.pos = from;
  const to = neighbors(from).find((h) => h.r === s.map.rows - 1 && isWater(s.map, h));
  assert.ok(to);
  s = resolveTurn(s, { ...defaultOrders(), path: [to] }, RULES, passiveEnemy);
  assert.equal(s.status, "durchbruch");
});

test("Geleit: Versorger folgt der Spur, beide müssen durch; Versorger gesunken = verloren", () => {
  let s = quiet(newGame({ seed: "G1", difficulty: "normal", shipClass: "fregatte", mission: "geleit", theater: "kueste" }));
  assert.ok(s.escort);
  const ed = exitDistances(s.map);
  for (let i = 0; i < 30 && s.status === "laufend"; i++) {
    const best = [...movePaths(s, "marsch", RULES).values()].sort((a, b) => (ed.get(key(a[a.length - 1]!)) ?? 99) - (ed.get(key(b[b.length - 1]!)) ?? 99))[0];
    const o: Orders = { ...defaultOrders(), path: s.objective?.shipArrived || !best ? [] : best };
    s = resolveTurn(s, o, RULES, passiveEnemy);
    if (s.status === "laufend" && s.escort) assert.ok(!same(s.escort.pos, s.ship.pos) || s.ship.pos.r === 0 || s.log.length === 1);
  }
  assert.equal(s.status, "durchbruch");
  assert.equal(s.escort?.arrived, true);
  const t = quiet(newGame({ seed: "G2", difficulty: "normal", shipClass: "korvette", mission: "geleit", theater: "sund" }));
  t.escort!.hull = 0;
  const r = resolveTurn(t, defaultOrders(), RULES, passiveEnemy);
  assert.equal(r.status, "verloren");
});

test("Minenlücke: Durchfahrt bis auf ein Feld vermint, Lagebrief nennt eine Lücke", () => {
  for (let i = 0; i < 6; i++) {
    const s = newGame({ seed: `M${i}`, difficulty: "normal", shipClass: "korvette", mission: "minenluecke", theater: "inselkette" });
    const gap = s.objective?.gap;
    assert.ok(gap && s.objective?.gapHint);
    const mf = s.threats.find((t) => t.id === "minenfeld-luecke");
    assert.ok(mf?.hexes?.length);
    assert.ok(!mf.hexes.some((h) => same(h, gap)));
    assert.ok(mf.hexes.every((h) => h.r === gap.r && terrain(s.map, h) === "flach"));
    const row = s.map.cells.slice(gap.r * s.map.cols, (gap.r + 1) * s.map.cols).filter((c) => c !== "land").length;
    assert.equal(row, mf.hexes.length + 1, "alle Wasserfelder der Reihe gehören zur Durchfahrt");
    assert.ok(s.marks.some((m) => m.id === "luecke"));
  }
});

test("Gegner-Schnittstelle: Sicht ohne wahre Lage des Spielers, eigener Gegner-Spieler wird benutzt", () => {
  const s = newGame({ seed: "E1", difficulty: "normal", shipClass: "korvette", theater: "fjord" });
  const v = enemyView(s, RULES);
  assert.ok(!("ship" in v));
  assert.ok(!JSON.stringify(v).includes('"track"') || v.sides.every((x) => x.track === null));
  assert.equal(v.targetClass, "korvette");
  let calls = 0;
  const hold: EnemyController = (view) => {
    calls++;
    return { moves: {}, activeSonar: [], holdFire: view.units.map((u) => u.id), sensorsOff: [] };
  };
  let g = s;
  for (let i = 0; i < 6 && g.status === "laufend"; i++) g = resolveTurn(g, { ...defaultOrders(), emission: "frei" }, RULES, hold);
  assert.equal(calls, g.log.length);
  assert.ok(g.log.every((t) => t.attacks.length === 0), "Feuerverbot: niemand schießt");
  assert.ok(g.threats.filter((t) => t.type !== "aufklaerer").every((t) => same(t.pos, s.threats.find((x) => x.id === t.id)!.pos)), "keine Bewegung befohlen");
});

test("Klügere Gegner: Schnellboot fährt auf den vermuteten Ort zu, U-Boot lauert an Engstelle", async () => {
  const { enemyAI, chokepoints, predictedPos } = await import("../src/index.ts");
  const s = newGame({ seed: "A1", difficulty: "normal", shipClass: "korvette" });
  const sb = s.threats.find((t) => t.type === "schnellboot")!;
  const side = s.sides.find((x) => x.id === "kueste")!;
  side.chain = 2;
  side.fixes = [{ pos: s.map.start, turn: s.turn }];
  const v = enemyView(s, RULES);
  const o = enemyAI(v, { state: 1 }, RULES);
  const dest = o.moves[sb.id]!;
  const d0 = exitDistances(s.map); // nur zur Sicherheit: Ziel liegt im Wasser
  assert.ok(d0.has(key(dest)));
  assert.ok(Math.abs(dest.r - s.map.start.r) < Math.abs(sb.pos.r - s.map.start.r) || dest.r >= sb.pos.r, "näher am vermuteten Ort");
  const p = predictedPos({ id: "k", chain: 1, track: null, report: null, assigned: null, fixes: [{ pos: { c: 4, r: 10 }, turn: 1 }, { pos: { c: 4, r: 8 }, turn: 2 }] }, 3, s.map);
  assert.ok(p && p.pos.r < 8, "Fahrt wird weitergeschoben");
  assert.ok(chokepoints(s.map).length > 0);
});

test("Pixel ↔ Feld: hexAt kehrt pixel um", () => {
  for (let r = 0; r < 17; r++)
    for (let c = 0; c < 13; c++) {
      const p = pixel({ c, r }, 30);
      assert.deepEqual(hexAt(p.x + 5, p.y - 4, 30), { c, r });
    }
});

test("Schauplätze: Fjord tief und schmal, Küste mit Moleneinfahrt, offene See fast ohne Land", () => {
  const land = (s: GameState) => s.map.cells.filter((c) => c === "land").length / s.map.cells.length;
  const f = newGame({ seed: "T1", difficulty: "normal", shipClass: "korvette", theater: "fjord" });
  const o = newGame({ seed: "T1", difficulty: "normal", shipClass: "korvette", theater: "offen", mission: "treffpunkt" });
  const k = newGame({ seed: "T1", difficulty: "normal", shipClass: "korvette", theater: "kueste" });
  assert.ok(land(f) > 0.5);
  assert.ok(land(o) < 0.15);
  assert.equal(k.map.cells.slice(2 * k.map.cols, 3 * k.map.cols).filter((c) => c === "eng").length, 2);
  assert.ok(o.cover && o.cover.freighters.length > 0 && o.cover.fronts.length > 0);
  const th: TheaterKey[] = ["sund", "fjord", "inselkette", "kueste", "offen"];
  assert.deepEqual(THEATER_KEYS, th);
});
