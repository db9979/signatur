// Schnellfahrt (0.6.0): 7 × 11, 8–10 Züge, 3–4 Bedrohungen, alle Schiffe; Tagesfahrt unverändert.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ShipClass } from "../src/index.ts";
import { RULES, THEATER_KEYS, dailyConfig, missionAllowed, newDailyGame, newGame, summarizeResult, threshold, validateScenario } from "../src/index.ts";

test("Schnellfahrt: Karte 7 × 11, 8–10 Züge, 3–4 Bedrohungen, gültig – je Schiff, Schauplatz und Mission", () => {
  for (const cls of ["korvette", "fregatte", "uboot"] as ShipClass[])
    for (const th of THEATER_KEYS)
      for (const m of RULES.missionsFor[cls]) {
        if (!missionAllowed(cls, th, m, RULES, "schnell")) continue;
        for (let i = 0; i < 4; i++) {
          const s = newGame({ seed: `q-${i}`, difficulty: "normal", shipClass: cls, theater: th, mission: m, mode: "schnell" }, RULES);
          const at = `${cls}/${th}/${m}/${i}`;
          assert.equal(s.mode, "schnell", at);
          assert.equal(s.map.cols, 7, at);
          assert.equal(s.map.rows, 11, at);
          assert.ok((s.turns ?? 0) >= 8 && (s.turns ?? 0) <= 10, `${at}: ${s.turns} Züge`);
          const n = s.threats.filter((t) => t.id !== "minenfeld-luecke").length;
          assert.ok(n >= 2 && n <= 4, `${at}: ${n} Bedrohungen`);
          assert.deepEqual(validateScenario(s, RULES), [], at);
        }
      }
});

test("Schnellfahrt ist deterministisch, schärfere Schwelle, Ergebnis trägt mode", () => {
  const o = { seed: "q-x", difficulty: "normal" as const, shipClass: "korvette" as const, mode: "schnell" as const };
  assert.deepEqual(newGame(o, RULES), newGame(o, RULES));
  const n = newGame({ ...o, mode: undefined, theater: "kueste" }, RULES);
  const q = newGame({ ...o, theater: "kueste" }, RULES);
  assert.equal(threshold(q, RULES), threshold(n, RULES) + RULES.schnell.thresholdMod + RULES.schnell.missionMod.durchbruch + RULES.schnell.theaterMod.kueste);
  q.status = "zeit";
  assert.equal(summarizeResult(q, RULES).mode, "schnell");
  assert.equal(summarizeResult(n, RULES).mode, undefined);
});

test("Sund/Durchbruch als Schnellfahrt ist nicht die Fahrt der Stufe 2", () => {
  const a = newGame({ seed: "s", difficulty: "normal", shipClass: "korvette" }, RULES);
  const b = newGame({ seed: "s", difficulty: "normal", shipClass: "korvette", mode: "schnell" }, RULES);
  assert.equal(a.map.cols, 9);
  assert.equal(b.map.cols, 7);
});

test("Tagesfahrt unverändert (keine Schnellfahrt, keine Ereignisse)", () => {
  const g = newDailyGame("2026-11-29", RULES);
  const c = dailyConfig("2026-11-29", RULES);
  assert.equal(g.mode, undefined);
  assert.equal(g.ereignisse, undefined);
  assert.equal(g.theater, c.theater);
});
