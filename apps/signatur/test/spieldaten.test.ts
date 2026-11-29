// Spieldaten-Datensatz: nur die erlaubten Felder, kein Seed, keine Befehle; Modus richtig erkannt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RULES, defaultOrders, newGame, resolveTurn } from "../src/core.ts";
import { datensatz, modusOf } from "../src/spieldaten.ts";

test("Datensatz ohne Personenbezug", () => {
  let g = newGame({ seed: "Geheim-777", difficulty: "normal", shipClass: "fregatte", mission: "geleit", theater: "fjord" }, RULES);
  g = resolveTurn({ ...g, equipped: true }, { ...defaultOrders(), speed: "schleich", emission: "still" }, RULES);
  const r = datensatz(g, modusOf(g, false), true, "2026-11-29");
  assert.deepEqual(Object.keys(r).sort(), ["aborted", "appVersion", "day", "difficulty", "maxChain", "mission", "mode", "rulesVersion", "score", "ship", "status", "theater", "turns"].sort());
  assert.equal(r.status, "abgebrochen");
  assert.equal(r.mode, "frei");
  assert.equal(r.turns, 1);
  assert.equal(r.score, 0);
  assert.ok(!JSON.stringify(r).includes("Geheim"));
  assert.equal(modusOf({ ...g, daily: "2026-11-29" }, false), "tages");
  assert.equal(modusOf(g, true), "feldzug");
  assert.equal(modusOf({ ...g, mode: "schnell" } as typeof g, true), "schnell");
});
