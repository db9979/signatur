import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Hex, Mark, Orders, Threat } from "../src/index.ts";
import { RULES, allHexes, campaignGame, defaultOrders, dist, isWater, newCampaign, passiveEnemy, resolveTurn, waffenVorschau } from "../src/index.ts";

const o = (x: Partial<Orders>): Orders => ({ ...defaultOrders(), ...x });

function offeneSee(): { s: GameState; mark: Mark; t: Threat } {
  const R = RULES;
  const s = structuredClone(campaignGame(newCampaign({ seed: "FP", shipClass: "korvette", legs: 4 }), R));
  s.theater = "offen";
  const pos = allHexes(s.map).find((h) => isWater(s.map, h) && dist(h, s.ship.pos) === 2) as Hex;
  const t: Threat = { id: "ziel-1", type: "aufklaerer", side: "kueste", pos, alive: true, ammo: 2, active: true, dir: 1, row: pos.r };
  const funk: Threat = { id: "funk-x", type: "peilstation", variant: "funkpeil", side: "kueste", pos: s.ship.pos, alive: true, ammo: 0, active: true, dir: 1, row: 0 };
  s.threats.push(t, funk);
  const mark: Mark = { id: "sicht-ziel-1-0", kind: "aufklaerer", label: "Ziel", pos, source: "sicht", turn: s.turn - 1, threatId: t.id };
  s.marks.push(mark);
  return { s, mark, t };
}

test("Luftabwehr unter Funkpeilstelle: Treffer bricht die Meldung nicht, Kette steigt, Ersatz schneller", () => {
  const R = structuredClone(RULES) as typeof RULES;
  R.waffen.fla.hit = 1;
  const { s, mark, t } = offeneSee();
  const side = s.sides.find((x) => x.id === "kueste") as GameState["sides"][number];
  side.chain = 3;
  side.report = { pos: s.ship.pos, turn: 0 };
  s.log.push({ ...(structuredClone(resolveTurn(s, o({}), R, passiveEnemy).log[0]) as GameState["log"][number]), turn: 0, contacts: [{ turn: 0, threatId: t.id, type: "aufklaerer", side: "kueste", sig: "radar", value: 3, dist: 2, need: 6, prob: 0.7, roll: 9, hit: true, aspect: null, causes: [] }] });
  assert.match(waffenVorschau(s, "fla", mark.id, R).text, /Funkpeilstelle hört dich/);
  const n = resolveTurn(s, o({ waffe: { art: "fla", ziel: mark.id }, emission: "frei" }), R, passiveEnemy);
  assert.equal(n.threats.find((x) => x.id === t.id)?.alive, false);
  const rec = n.log[n.log.length - 1]?.waffen?.[0];
  assert.equal(rec?.bruch, undefined);
  assert.ok((rec?.kette.nachher ?? 0) >= 3); // Meldung bleibt (ohne Funkpeilstelle: höchstens Verfolgen)
  assert.equal(n.ersatz?.[0]?.zug, s.turn + R.waffen.fla.funk.ersatz);
  assert.ok(n.messages.some((m) => /Die Funkpeilstelle hört dein Feuerleitradar/.test(m.text)));
});
