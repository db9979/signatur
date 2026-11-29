// Laufbahn (0.6.0): Erfahrung, Dienstgrade, Freischaltungen, „Alles freischalten“, Vorschlag „Nächste Fahrt“.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { FahrtErgebnis } from "../src/index.ts";
import { RULES, careerFrom, isUnlocked, nextRideSuggestion, rankOf, unlocked } from "../src/index.ts";

function res(x: Partial<FahrtErgebnis> = {}): FahrtErgebnis {
  return {
    seed: "s",
    mission: "durchbruch",
    theater: "sund",
    shipClass: "korvette",
    difficulty: "normal",
    status: "durchbruch",
    success: true,
    turns: 10,
    turnsMax: 12,
    hull: 6,
    hullMax: 6,
    hits: 0,
    maxChain: 1,
    score: 800,
    rank: "Schatten",
    shotsFired: 0,
    defenseUsed: 0,
    allNight: false,
    mineHits: 0,
    escortHits: null,
    neverSurfaced: null,
    briefMissing: 0,
    briefMissingFound: 0,
    ...x,
  };
}
const R = RULES;
const xpOf = (i: number) => (R.laufbahn.ranks[i] as { xp: number }).xp;

test("Dienstgrade nach Erfahrung", () => {
  assert.equal(rankOf(0, R).name, "Fähnrich zur See");
  assert.equal(rankOf(xpOf(1) - 1, R).index, 0);
  assert.equal(rankOf(xpOf(1), R).name, "Leutnant zur See");
  assert.equal(rankOf(xpOf(2), R).name, "Kapitänleutnant");
  assert.equal(rankOf(10 ** 7, R).name, "Flottillenadmiral");
  assert.equal(rankOf(10 ** 7, R).next, null);
  assert.deepEqual(rankOf(0, R).next, { name: "Leutnant zur See", xp: xpOf(1) });
});

test("Erfahrung: Punkte, +200 je erstmals bestandener Mission/Schauplatz/Schiff, +100 Tagesfahrt", () => {
  const c = careerFrom([res({ score: 800 })], R);
  assert.equal(c.xp, 800 + 3 * 200);
  const c2 = careerFrom([res({ score: 800 }), res({ score: 700 })], R);
  assert.equal(c2.xp, 800 + 600 + 700);
  const failed = careerFrom([res({ success: false, status: "zeit", score: 300 })], R);
  assert.equal(failed.xp, 300);
  const daily = careerFrom([res({ date: "2026-11-29", shipClass: "uboot", theater: "offen", mission: "treffpunkt", score: 500 })], R);
  assert.equal(daily.xp, 500 + 600 + 100);
  assert.equal(careerFrom([res({ score: -50, success: false })], R).xp, 0);
});

test("Gesperrte Inhalte (Alles freischalten) bringen keine Erfahrung; Schnellfahrt halb, ohne Boni", () => {
  const c = careerFrom([res({ shipClass: "fregatte", score: 900 })], R);
  assert.equal(c.xp, 0);
  assert.equal(c.log[0]?.locked, true);
  const q = careerFrom([res({ mode: "schnell", score: 800 })], R);
  assert.equal(q.xp, 400);
});

test("Freischaltungen je Dienstgrad", () => {
  const f = unlocked({ rank: rankOf(0, R) }, {}, R);
  assert.deepEqual(f.ships, ["korvette"]);
  assert.deepEqual(f.theaters, ["sund"]);
  assert.deepEqual(f.difficulties, ["leicht", "normal"]);
  assert.ok(f.modes.includes("schnell") && !f.modes.includes("feldzug"));
  const kl = { rank: rankOf(xpOf(2), R) };
  assert.ok(isUnlocked(kl, { shipClass: "fregatte", theater: "kueste", mission: "minenluecke", difficulty: "schwer" }, {}, R));
  assert.equal(isUnlocked(kl, { shipClass: "fregatte", theater: "inselkette", mission: "durchbruch", difficulty: "normal" }, {}, R), false);
  const fk = { rank: rankOf(xpOf(4), R) };
  assert.ok(isUnlocked(fk, { shipClass: "uboot", theater: "fjord", mission: "abfangen", difficulty: "normal" }, {}, R));
  assert.equal(isUnlocked(fk, { shipClass: "uboot", theater: "kueste", mission: "durchbruch", difficulty: "normal" }, {}, R), false);
  const kz = { rank: rankOf(xpOf(5), R) };
  assert.ok(isUnlocked(kz, { shipClass: "uboot", theater: "offen", mission: "sperrlinie", difficulty: "schwer" }, {}, R));
  assert.equal(unlocked(kz, {}, R).badge, false);
  assert.equal(unlocked({ rank: rankOf(xpOf(6), R) }, {}, R).badge, true);
});

test("Tagesfahrt immer offen; Alles freischalten öffnet alles", () => {
  const f = { rank: rankOf(0, R) };
  assert.ok(isUnlocked(f, { shipClass: "uboot", theater: "offen", mission: "abschuetteln", difficulty: "schwer", mode: "tagesfahrt" }, {}, R));
  assert.equal(isUnlocked(f, { shipClass: "uboot", theater: "offen", mission: "abschuetteln", difficulty: "schwer" }, {}, R), false);
  assert.ok(isUnlocked(f, { shipClass: "uboot", theater: "offen", mission: "abschuetteln", difficulty: "schwer" }, { allesFreischalten: true }, R));
  assert.equal(isUnlocked(f, { shipClass: "korvette", theater: "sund", mission: "durchbruch", difficulty: "normal", mode: "feldzug" }, {}, R), false);
});

test("Nächste Fahrt: knapp gescheitert, neu freigeschaltet, noch nicht bestanden", () => {
  const empty = careerFrom([], R);
  const s0 = nextRideSuggestion(empty, [], R);
  assert.equal(s0.shipClass, "korvette");
  assert.equal(s0.theater, "sund");
  assert.ok(s0.grund.length > 5);
  const lost = [res({ score: 900 }), res({ success: false, status: "zeit", score: 200, difficulty: "normal" })];
  lost[1] = { ...lost[1]!, mission: "durchbruch" };
  const c = careerFrom([res({ score: 900 }), res({ success: false, status: "zeit", score: 200, seed: "x" })], R);
  const k = nextRideSuggestion(c, [res({ score: 900, success: true }), res({ success: false, status: "zeit", score: 200, theater: "sund", mission: "durchbruch" })], R);
  // Durchbruch im Sund schon einmal bestanden → kein „knapp“, sondern das Nächste
  assert.notEqual(k.art, "knapp");
  const fail = [res({ success: false, status: "zeit", score: 200 })];
  const k2 = nextRideSuggestion(careerFrom(fail, R), fail, R);
  assert.equal(k2.art, "knapp");
  assert.match(k2.grund, /Knapp gescheitert \(Zeit abgelaufen\)/);
  // Leutnant: Fjord und Lauschposten neu
  const lt = Array.from({ length: 4 }, (_, i) => res({ score: 900, seed: `r${i}` }));
  const cl = careerFrom(lt, R);
  assert.ok(cl.rank.index >= 1);
  const n = nextRideSuggestion(cl, lt, R);
  assert.equal(n.art, "neu");
  assert.ok(isUnlocked(cl, n, {}, R));
});

test("Nachberechnung ist deterministisch und folgt der Reihenfolge", () => {
  const list = [res({ score: 600 }), res({ shipClass: "fregatte", score: 900 }), res({ score: 700 })];
  assert.deepEqual(careerFrom(list, R), careerFrom(list, R));
  assert.equal(careerFrom(list, R).log[1]?.locked, true);
});
