import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Orders } from "../src/index.ts";
import {
  RULES,
  allowedSpeeds,
  buildDebrief,
  envOf,
  defaultOrders,
  exitDistances,
  key,
  movePaths,
  newGame,
  pathLimit,
  planPath,
  reachable,
  resolveTurn,
  shareText,
  terrain,
} from "../src/index.ts";

/** Fährt jeden Zug so weit wie möglich nach Norden. */
function northOrders(s: GameState, o: Partial<Orders> = {}): Orders {
  const base = { ...defaultOrders(), ...o };
  if (!allowedSpeeds(s.ship, RULES, envOf(s)).includes(base.speed)) base.speed = allowedSpeeds(s.ship, RULES, envOf(s)).includes("marsch") ? "marsch" : "schleich";
  const ed = exitDistances(s.map);
  const best = reachable(s, base.speed, RULES).sort((a, b) => (ed.get(key(a)) ?? 99) - (ed.get(key(b)) ?? 99))[0];
  return { ...base, path: best ? (planPath(s, best, base.speed, RULES) ?? []) : [] };
}

test("Neue Fahrt: gleicher Seed = gleiche Fahrt, Bedrohungen je Schwierigkeit", () => {
  const a = newGame({ seed: "Bake-1", difficulty: "normal", shipClass: "korvette" });
  const b = newGame({ seed: "Bake-1", difficulty: "normal", shipClass: "korvette" });
  assert.deepEqual(a, b);
  const counts = { leicht: [3, 4], normal: [5, 6], schwer: [7, 8] } as const;
  for (const d of ["leicht", "normal", "schwer"] as const) {
    for (let i = 0; i < 20; i++) {
      const s = newGame({ seed: `z${i}`, difficulty: d, shipClass: "fregatte" });
      assert.ok(s.threats.length >= counts[d][0] && s.threats.length <= counts[d][1], `${d}: ${s.threats.length}`);
      if (d === "leicht") assert.ok(!s.threats.some((t) => t.type === "batterie"));
      for (const t of s.threats) {
        if (t.type === "uboot") assert.equal(terrain(s.map, t.pos), "tief");
        if (["kuestenradar", "peilstation", "batterie"].includes(t.type)) assert.equal(terrain(s.map, t.pos), "land");
      }
    }
  }
});

test("Spieler sieht nur Verdachtsmarken, nie die wahren Orte im Lagebrief", () => {
  const s = newGame({ seed: "Brief", difficulty: "normal", shipClass: "korvette" });
  assert.ok(s.marks.length > 0);
  assert.ok(s.marks.every((m) => m.source === "lagebrief"));
  assert.ok(!s.marks.some((m) => m.kind === "aufklaerer"));
});

test("Zug auflösen: rein (Eingabe bleibt gleich) und deterministisch, auch nach JSON-Rundreise", () => {
  const s0 = newGame({ seed: "Rein", difficulty: "schwer", shipClass: "korvette" });
  const copy = structuredClone(s0);
  const o = northOrders(s0);
  const s1 = resolveTurn(s0, o);
  assert.deepEqual(s0, copy, "Eingabe unverändert");
  assert.deepEqual(resolveTurn(JSON.parse(JSON.stringify(s0)), o), s1);
  assert.equal(s1.turn, 2);
  assert.equal(s1.log.length, 1);
});

test("Ungültige Befehle werden abgelehnt", () => {
  const s = newGame({ seed: "Falsch", difficulty: "normal", shipClass: "korvette" });
  assert.throws(() => resolveTurn(s, { ...defaultOrders(), path: [{ c: 0, r: 0 }] }));
  assert.throws(() => resolveTurn(s, { ...defaultOrders(), irSuppression: true, fightFire: true }));
  assert.throws(() => resolveTurn(s, { ...defaultOrders(), degauss: true }));
});

test("Äußerste Fahrt nur im Tiefwasser", () => {
  const s = newGame({ seed: "Tief", difficulty: "normal", shipClass: "korvette" });
  for (const p of movePaths(s, "aeusserste", RULES).values()) {
    assert.ok(p.length <= pathLimit(s, p, "aeusserste", RULES));
    if (p.length === 3) assert.ok(p.every((h) => terrain(s.map, h) === "tief"));
  }
});

test("Fahrt endet: Durchbruch, Versenkt oder Zeit; Nachbesprechung passt dazu", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    let s = newGame({ seed: `ende-${i}`, difficulty: i % 2 ? "schwer" : "normal", shipClass: "korvette" });
    while (s.status === "laufend") s = resolveTurn(s, northOrders(s, { speed: "aeusserste", emission: "frei" }));
    seen.add(s.status);
    assert.ok(s.log.length <= RULES.turns);
    const d = buildDebrief(s);
    assert.equal(d.contactsByTurn.length, s.log.length);
    assert.equal(d.chains[0]?.values.length, s.log.length);
    if (s.status === "durchbruch") assert.ok(d.total >= RULES.score.goal - 100);
    if (s.status === "versenkt") assert.equal(d.rank, "Versenkt");
    if (d.sigShares.length) assert.ok(Math.abs(d.sigShares.reduce((a, x) => a + x.share, 0) - 1) < 1e-9);
    for (const t of s.log) for (const c of t.contacts) assert.equal(c.hit, c.roll >= c.need);
    assert.ok(shareText(s, d).startsWith("Signatur"));
  }
  assert.ok(seen.has("durchbruch") && seen.has("versenkt"), [...seen].join());
});

test("Liegenbleiben zwölf Züge lang: Zeit abgelaufen", () => {
  let s = newGame({ seed: "Warten", difficulty: "leicht", shipClass: "fregatte" });
  while (s.status === "laufend") s = resolveTurn(s, { ...defaultOrders(), emission: "still" });
  assert.ok(s.status === "zeit" || s.status === "versenkt");
  if (s.status === "zeit") assert.equal(s.log.length, RULES.turns);
});

test("Wertung nach Vorlage", () => {
  let s = newGame({ seed: "Wertung", difficulty: "leicht", shipClass: "fregatte" });
  while (s.status === "laufend") s = resolveTurn(s, northOrders(s, { emission: "still", speed: "marsch" }));
  const d = buildDebrief(s);
  const sum = d.score.reduce((a, b) => a + b.points, 0);
  assert.equal(d.total, sum);
  if (s.status === "durchbruch") {
    assert.equal(d.score[0]?.points, 500);
    assert.equal(d.score[1]?.points, (RULES.turns - s.log.length) * 30);
  }
});
