import { test } from "node:test";
import assert from "node:assert/strict";
import type { ContactRecord, Side, Threat } from "../src/index.ts";
import {
  RULES,
  advanceChain,
  aspectFor,
  decoyChance,
  defaultOrders,
  isPositional,
  newShip,
  playerBreaks,
  signatures,
  warningTime,
} from "../src/index.ts";

const side = (chain = 0): Side => ({ id: "kueste", chain, maxChain: chain, report: null, track: null, assigned: null });
const threat = (type: Threat["type"], c: number, r: number, ammo = 0): Threat => ({
  id: `${type}-x`,
  type,
  side: "kueste",
  pos: { c, r },
  alive: true,
  ammo,
  active: true,
  dir: 1,
  row: r,
});
const contact = (type: ContactRecord["type"], hit: boolean, value = 4): ContactRecord => ({
  turn: 1,
  threatId: `${type}-x`,
  type,
  side: "kueste",
  sig: type === "peilstation" ? "abstrahlung" : "radar",
  value,
  dist: 2,
  need: 7,
  prob: 0.5,
  roll: hit ? 9 : 4,
  hit,
  aspect: null,
  causes: [],
});

const TAG = { night: false, weather: "klar" } as const;
const NACHT = { night: true, weather: "klar" } as const;

test("Signaturen: Haltung wirkt wie in der Tabelle", () => {
  const ship = newShip("korvette", { c: 4, r: 12 }, RULES);
  const marsch = signatures(ship, { ...defaultOrders(), speed: "marsch", emission: "begrenzt" }, TAG, RULES);
  assert.deepEqual(marsch, { radar: 3, ir: 3, akustik: 3, magnetik: 3, sicht: 2, abstrahlung: 3 });
  const leise = signatures(ship, { ...defaultOrders(), speed: "schleich", emission: "still", irSuppression: true }, TAG, RULES);
  assert.equal(leise.akustik, 2);
  assert.equal(leise.ir, 1);
  assert.equal(leise.abstrahlung, 1);
  const laut = signatures(ship, { ...defaultOrders(), speed: "aeusserste", emission: "frei" }, TAG, RULES);
  assert.equal(laut.akustik, 5);
  assert.equal(laut.sicht, 3);
  assert.equal(laut.abstrahlung, RULES.emission.frei.abstrahlung);
  const nacht = signatures(ship, { ...defaultOrders(), darken: true }, NACHT, RULES);
  assert.equal(nacht.sicht, 1, "Sicht 2 − 2 Nacht − 1 Abdunkeln, mindestens 1");
  ship.fire = true;
  const brennt = signatures(ship, defaultOrders(), TAG, RULES);
  assert.equal(brennt.ir, 5);
  assert.equal(signatures(ship, { ...defaultOrders(), fightFire: true }, TAG, RULES).ir, 3);
});

test("Lage: Bug/Heck, schräg, Breitseite", () => {
  assert.equal(aspectFor(0, 10, RULES), "bug");
  assert.equal(aspectFor(0, 175, RULES), "bug");
  assert.equal(aspectFor(0, 90, RULES), "breit");
  assert.equal(aspectFor(0, 45, RULES), "schraeg");
});

test("Kette: Sensoren bringen höchstens bis Verfolgen, ohne Schützen keine Meldung", () => {
  const s = side();
  const threats = [threat("kuestenradar", 1, 1)];
  advanceChain(s, [contact("kuestenradar", true)], threats, { c: 4, r: 5 }, 1, RULES);
  assert.equal(s.chain, 1);
  advanceChain(s, [contact("kuestenradar", true)], threats, { c: 4, r: 5 }, 2, RULES);
  advanceChain(s, [contact("kuestenradar", true)], threats, { c: 4, r: 5 }, 3, RULES);
  assert.equal(s.chain, 2);
  advanceChain(s, [contact("kuestenradar", false)], threats, { c: 4, r: 5 }, 4, RULES);
  assert.equal(s.chain, 1, "kein Kontakt: Spur verblasst");
});

test("Kette: mit Batterie bis zum Abschuss, Haken schlagen bricht die Meldung", () => {
  const s = side();
  const threats = [threat("kuestenradar", 1, 1), threat("batterie", 2, 2, 3)];
  const pos = { c: 4, r: 5 };
  let launched = false;
  for (let t = 1; t <= 6 && !launched; t++) {
    const r = advanceChain(s, [contact("kuestenradar", true)], threats, pos, t, RULES);
    launched = r.launch !== null;
  }
  assert.ok(launched, "Abschuss erreicht");
  const b = side(3);
  b.report = { pos, turn: 1 };
  const ev = playerBreaks(b, 2, 150, false, RULES);
  assert.equal(b.chain, 2);
  assert.equal(b.report, null);
  assert.ok(ev[0]?.includes("Haken"));
  const c = side(3);
  playerBreaks(c, 1, 150, false, RULES);
  assert.equal(c.chain, 3, "1 Hex reicht nicht");
  const d = side(4);
  d.assigned = "batterie-x";
  playerBreaks(d, 1, 90, true, RULES);
  assert.equal(d.chain, 3, "still + Kurswechsel bricht die Feuerlösung");
});

test("Kette: Abschuss erst im Zug nach dem Zuweisen", () => {
  const s = side(3);
  s.report = { pos: { c: 4, r: 5 }, turn: 1 };
  const threats = [threat("kuestenradar", 1, 1), threat("batterie", 2, 2, 3)];
  const r1 = advanceChain(s, [contact("kuestenradar", true), contact("kuestenradar", true)], threats, { c: 4, r: 5 }, 2, RULES);
  assert.equal(r1.to, 4);
  assert.equal(r1.launch, null);
  const r2 = advanceChain(s, [contact("kuestenradar", true)], threats, { c: 4, r: 5 }, 3, RULES);
  assert.ok(r2.launch);
});

test("Peilstation liefert nur bei starker Abstrahlung einen Ort", () => {
  assert.equal(isPositional(contact("peilstation", true, 3), RULES), false);
  assert.equal(isPositional(contact("peilstation", true, 5), RULES), true);
  assert.equal(isPositional(contact("kuestenradar", true, 1), RULES), true);
  const s = side();
  advanceChain(s, [contact("peilstation", true, 3)], [threat("batterie", 2, 2, 3)], { c: 4, r: 5 }, 1, RULES);
  advanceChain(s, [contact("peilstation", true, 3)], [threat("batterie", 2, 2, 3)], { c: 4, r: 5 }, 2, RULES);
  advanceChain(s, [contact("peilstation", true, 3)], [threat("batterie", 2, 2, 3)], { c: 4, r: 5 }, 3, RULES);
  assert.ok(s.chain <= 2, "ohne Ort keine Meldung");
});

test("Abwehr: Warnzeit und Täuschkörperformel", () => {
  assert.equal(warningTime("frei", 9, RULES), "lang");
  assert.equal(warningTime("frei", 4, RULES), "normal");
  assert.equal(warningTime("begrenzt", 9, RULES), "normal");
  assert.equal(warningTime("still", 9, RULES), "kurz");
  assert.equal(warningTime("frei", 2, RULES), "kurz");
  // Kleinere Signatur → bessere Täuschung
  assert.ok(decoyChance(1, RULES) > decoyChance(3, RULES));
  assert.ok(decoyChance(3, RULES) > decoyChance(5, RULES));
  const d = RULES.defense;
  assert.equal(decoyChance(2, RULES), Math.min(d.decoyMax, d.decoyBase + d.decoyPerPoint * (d.decoyRef - 2)));
});
