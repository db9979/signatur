import { test } from "node:test";
import assert from "node:assert/strict";
import {
  RULES,
  allHexes,
  angleDiff,
  bearing,
  dist,
  exitDistances,
  fmtBearing,
  generateMap,
  hasLos,
  int,
  isWater,
  key,
  line,
  makeRng,
  neighbors,
  next,
  p2d6AtLeast,
  terrain,
} from "../src/index.ts";

test("Zufall: gleicher Seed gleiche Folge, anderer Seed andere", () => {
  const a = makeRng("Kimm-1");
  const b = makeRng("Kimm-1");
  const c = makeRng("Kimm-2");
  const sa = Array.from({ length: 20 }, () => next(a));
  assert.deepEqual(sa, Array.from({ length: 20 }, () => next(b)));
  assert.notDeepEqual(sa, Array.from({ length: 20 }, () => next(c)));
  for (const x of sa) assert.ok(x >= 0 && x < 1);
});

test("Zufall: Ganzzahlen bleiben im Bereich und treffen alle Werte", () => {
  const r = makeRng(7);
  const seen = new Set<number>();
  for (let i = 0; i < 2000; i++) {
    const v = int(r, 1, 6);
    assert.ok(v >= 1 && v <= 6);
    seen.add(v);
  }
  assert.equal(seen.size, 6);
});

test("2W6: Wahrscheinlichkeiten", () => {
  assert.equal(p2d6AtLeast(2), 1);
  assert.equal(p2d6AtLeast(13), 0);
  assert.equal(p2d6AtLeast(12), 1 / 36);
  assert.equal(p2d6AtLeast(7), 21 / 36);
});

test("Hex: Nachbarn, Entfernung, Linie", () => {
  const h = { c: 4, r: 5 };
  const ns = neighbors(h);
  assert.equal(ns.length, 6);
  for (const n of ns) assert.equal(dist(h, n), 1);
  assert.equal(dist({ c: 0, r: 0 }, { c: 0, r: 4 }), 4);
  const l = line({ c: 1, r: 1 }, { c: 6, r: 8 });
  assert.equal(l.length, dist({ c: 1, r: 1 }, { c: 6, r: 8 }) + 1);
  for (let i = 1; i < l.length; i++) assert.equal(dist(l[i - 1]!, l[i]!), 1);
});

test("Hex: Peilungen nach Kompass", () => {
  assert.ok(angleDiff(bearing({ c: 4, r: 6 }, { c: 6, r: 6 }), 90) < 1, "Osten");
  assert.ok(angleDiff(bearing({ c: 4, r: 6 }, { c: 2, r: 6 }), 270) < 1, "Westen");
  assert.ok(angleDiff(bearing({ c: 4, r: 6 }, { c: 4, r: 2 }), 0) < 1, "Norden");
  assert.equal(angleDiff(350, 10), 20);
  assert.equal(fmtBearing(14.4), "014");
  assert.equal(fmtBearing(359.7), "000");
});

test("Karte: 9 × 13, deterministisch, Durchfahrt im gewünschten Längenbereich", () => {
  for (let s = 0; s < 40; s++) {
    const m = generateMap(makeRng(`karte-${s}`), RULES);
    assert.equal(m.cols, 9);
    assert.equal(m.rows, 13);
    assert.equal(m.cells.length, 117);
    assert.ok(isWater(m, m.start));
    assert.equal(m.start.r, 12);
    const d = exitDistances(m).get(key(m.start));
    assert.ok(d !== undefined, "Ausgang erreichbar");
    assert.ok(d >= RULES.map.minPath - 2 && d <= RULES.map.maxPath, `Weglänge ${d}`);
    assert.ok(m.cells.includes("eng") && m.cells.includes("tief") && m.cells.includes("flach") && m.cells.includes("land"));
    assert.deepEqual(generateMap(makeRng(`karte-${s}`), RULES), m);
  }
});

test("Karte: Land schattet ab, Wasser nicht", () => {
  const m = generateMap(makeRng("schatten"), RULES);
  let shadowSeen = false;
  for (const a of allHexes(m).filter((h) => isWater(m, h))) {
    for (const b of allHexes(m).filter((h) => isWater(m, h))) {
      const between = line(a, b).slice(1, -1);
      const blocked = between.some((h) => terrain(m, h) === "land");
      assert.equal(hasLos(m, a, b), !blocked);
      if (blocked) shadowSeen = true;
    }
  }
  assert.ok(shadowSeen);
});
