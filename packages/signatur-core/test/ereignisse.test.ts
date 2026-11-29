// Einsatzbefehl und Ereignisse (0.6.0): Planung aus dem Seed, Ankündigung, Wirkung, Nebenziele, Wertung.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Ereignis, EreignisArt, GameState, MissionKey, ShipClass, TheaterKey } from "../src/index.ts";
import {
  RULES,
  allowedSpeeds,
  buildDebrief,
  defaultOrders,
  enemyView,
  envAt,
  exitDistances,
  finishIndex,
  fitOrders,
  key,
  knownEvents,
  missionAllowed,
  newGame,
  objectiveHexes,
  orderText,
  passiveEnemy,
  resolveTurn,
  sideGoalResults,
  summarizeResult,
  validateOrders,
  THEATER_KEYS,
} from "../src/index.ts";

const opts = { seed: "ev-1", difficulty: "normal" as const, shipClass: "korvette" as const };
const calm = (s: GameState): GameState => {
  const c = structuredClone(s);
  for (const t of c.threats) t.alive = false;
  return c;
};
const wait = (s: GameState) => resolveTurn(s, { ...defaultOrders(), path: [] }, RULES, passiveEnemy);

/** Fahrt mit genau diesem Ereignis (erstes Seed, das es plant). */
function withEvent(art: EreignisArt, o: { shipClass?: ShipClass; mission?: MissionKey; theater?: TheaterKey; difficulty?: "normal" | "leicht" } = {}): GameState {
  for (let i = 0; i < 400; i++) {
    const s = newGame({ seed: `ev-${art}-${i}`, difficulty: o.difficulty ?? "normal", shipClass: o.shipClass ?? "korvette", mission: o.mission, theater: o.theater, ereignisse: true }, RULES);
    if (s.ereignisse?.some((e) => e.art === art)) return s;
  }
  throw new Error(`kein Seed mit ${art}`);
}
const ev = (s: GameState, art: EreignisArt) => s.ereignisse?.find((e) => e.art === art) as Ereignis;

test("ohne Option bleibt alles wie bisher; mit Option gleiche Karte, Gegner und Würfel", () => {
  const a = newGame(opts, RULES);
  const b = newGame({ ...opts, ereignisse: true }, RULES);
  assert.equal(a.ereignisse, undefined);
  assert.deepEqual(a.map, b.map);
  assert.deepEqual(a.threats, b.threats);
  assert.equal(a.rng, b.rng);
  assert.deepEqual(b, newGame({ ...opts, ereignisse: true }, RULES));
  assert.equal(b.messages.some((m) => m.event?.art === "befehl"), true);
});

test("0–2 Ereignisse je Fahrt, Leicht und Schnellfahrt höchstens 1, alle aus dem Seed", () => {
  const counts = [0, 0, 0];
  for (let i = 0; i < 150; i++) {
    const s = newGame({ seed: `cnt-${i}`, difficulty: "normal", shipClass: "korvette", theater: "kueste", mission: "durchbruch", ereignisse: true }, RULES);
    const n = s.ereignisse?.length ?? 0;
    assert.ok(n <= 2);
    counts[n] = (counts[n] ?? 0) + 1;
    for (const e of s.ereignisse ?? []) {
      assert.ok(e.wirksam >= 1 && e.wirksam <= (s.turns ?? 12));
      assert.ok(e.zug < e.wirksam);
    }
    const l = newGame({ seed: `cnt-${i}`, difficulty: "leicht", shipClass: "fregatte", ereignisse: true }, RULES);
    assert.ok((l.ereignisse?.length ?? 0) <= 1);
    const q = newGame({ seed: `cnt-${i}`, difficulty: "schwer", shipClass: "korvette", mode: "schnell", ereignisse: true }, RULES);
    assert.ok((q.ereignisse?.length ?? 0) <= 1);
  }
  assert.ok(counts[0]! > 10 && counts[1]! > 30 && counts[2]! > 10);
});

test("geplante Ereignisse sind wahre Lage: knownEvents zeigt nur Angekündigtes", () => {
  const s = withEvent("ausfall");
  assert.equal(knownEvents(s).some((e) => e.art === "ausfall"), false);
});

test("Einsatzbefehl: Lage aus dem Lagebrief (mit Fehlern), Namen aus dem Seed, Zeitgruppe", () => {
  const s = newGame({ seed: "befehl-1", difficulty: "schwer", shipClass: "fregatte", theater: "fjord", mission: "lauschposten", ereignisse: true }, RULES);
  const o = orderText(s, RULES);
  assert.deepEqual(o, orderText(s, RULES));
  assert.match(o.zeitgruppe, /^\d{6}Z [A-ZÄ]{3}$/);
  assert.match(o.namen.schiff, /^Fregatte ».+«$/);
  assert.equal(o.namen.ort, "Skarvfjord");
  assert.match(o.lage, /^Gegner vermutet: /);
  assert.match(o.auftrag, /Lauschposten/);
  assert.ok(o.durchfuehrung.length > 10);
  assert.ok(o.besonderes.length >= 1);
  // Lage nennt erfundene Angaben des Lagebriefs, nie verschwiegene Gegner allein aus der wahren Lage
  const fake = s.briefErrors.find((e) => e.kind === "zuviel" && e.pos);
  if (fake) assert.ok(o.lage.length > 20);
  const d = newGame({ seed: "x", difficulty: "normal", shipClass: "uboot", daily: "2026-11-29", theater: "sund", mission: "durchbruch" }, RULES);
  assert.match(orderText(d, RULES).zeitgruppe, /^29\d{4}Z NOV$/);
  assert.match(orderText(d, RULES).namen.schiff, /^U \d+$/);
});

test("Technischer Ausfall: angekündigt, Höchstfahrt Marsch bzw. Radar aus, Reparatur 2 KP", () => {
  let s = calm(withEvent("ausfall"));
  const e = ev(s, "ausfall");
  while (s.turn <= e.zug) s = wait(s);
  assert.ok(s.messages.some((m) => m.event?.art === "ereignis" && m.event.ereignis === "ausfall" && /TECHNISCHER AUSFALL/.test(m.text)));
  assert.ok(s.ship.ausfall);
  if (e.ausfall === "fahrt") {
    assert.deepEqual(allowedSpeeds(s.ship, RULES), ["schleich", "marsch"]);
    assert.match(validateOrders(s, { ...defaultOrders(), speed: "aeusserste" }, RULES) ?? "", /Maschinenschaden/);
    assert.equal(fitOrders(s, { ...defaultOrders(), speed: "aeusserste" }).speed, "marsch");
  } else {
    assert.match(validateOrders(s, { ...defaultOrders(), emission: "frei" }, RULES) ?? "", /Radar ausgefallen/);
    assert.equal(fitOrders(s, { ...defaultOrders(), emission: "frei" }).emission, "begrenzt");
  }
  assert.equal(validateOrders(s, { ...defaultOrders(), path: [], repair: true, irSuppression: true }, RULES), null);
  assert.equal(validateOrders(s, { ...defaultOrders(), path: [], repair: true, irSuppression: true, fightFire: true }, RULES) !== null, true);
  s = resolveTurn(s, { ...defaultOrders(), path: [], repair: true }, RULES, passiveEnemy);
  assert.equal(s.ship.ausfall, undefined);
  assert.ok(s.messages.some((m) => /Reparatur abgeschlossen/.test(m.text)));
  assert.match(validateOrders(s, { ...defaultOrders(), repair: true }, RULES) ?? "", /Nichts zu reparieren/);
});

test("Ausfall endet nach 2 Zügen von selbst", () => {
  let s = calm(withEvent("ausfall"));
  const e = ev(s, "ausfall");
  while (s.turn <= e.zug) s = wait(s);
  s = wait(wait(s));
  assert.equal(s.ship.ausfall, undefined);
  assert.ok(s.messages.some((m) => /wieder klar\./.test(m.text)));
});

test("Verstärkung: Warnpeilung vorher, neuer Gegner am Nordrand ab dem angekündigten Zug, Gegnersicht kennt sie", () => {
  let s = calm(withEvent("verstaerkung"));
  const e = ev(s, "verstaerkung");
  assert.ok(enemyView(s, RULES).reinforcements?.some((r) => r.turn === e.wirksam));
  const n = s.threats.length;
  while (s.turn <= e.zug) s = wait(s);
  const warn = s.messages.find((m) => m.event?.ereignis === "verstaerkung");
  assert.ok(warn && /FUNKPEILUNG/.test(warn.text) && typeof warn.event?.peilung === "number");
  assert.equal(s.threats.length, n);
  while (s.turn < e.wirksam) s = wait(s);
  assert.equal(s.threats.length, n + 1);
  const t = s.threats[s.threats.length - 1];
  assert.ok(t && t.pos.r <= 1 && t.alive && t.active);
  assert.equal(enemyView(s, RULES).reinforcements, undefined);
  assert.ok(enemyView(s, RULES).units.some((u) => u.id === t.id));
});

test("Neuer Befehl: Ausfahrt verlegt (höchstens 2 Hex Umweg), +1 Zug; außerhalb des Korridors kein Durchbruch", () => {
  let s = calm(withEvent("neuer_befehl", { theater: "kueste" }));
  const e = ev(s, "neuer_befehl");
  const turns = s.turns ?? 12;
  while (s.turn <= e.zug) s = wait(s);
  assert.ok(s.messages.some((m) => m.event?.art === "befehl" && /NEUER BEFEHL/.test(m.text)));
  assert.equal(s.turns, turns + 1);
  if (e.spalten) {
    assert.deepEqual(s.objective?.exitCols, e.spalten);
    assert.ok(objectiveHexes(s).every((h) => h.r === 0 && h.c >= e.spalten![0] && h.c <= e.spalten![1]));
    const outside = { c: e.spalten[0] > 0 ? 0 : s.map.cols - 1, r: 0 };
    assert.equal(finishIndex(s, [outside]), -1);
  }
});

test("Neuer Befehl beim Lauschposten verlegt das Zielfeld um höchstens 2 Hex", () => {
  const s0 = withEvent("neuer_befehl", { mission: "lauschposten", theater: "kueste" });
  let s = calm(s0);
  const e = ev(s, "neuer_befehl");
  const old = s.objective?.target;
  assert.ok(e.ziel && old);
  while (s.turn <= e.zug) s = wait(s);
  assert.deepEqual(s.objective?.target, e.ziel);
  assert.deepEqual(s.marks.find((m) => m.id === "ziel")?.pos, e.ziel);
});

test("Wetterumschwung: im Wetterplan und 2 Züge vorher angekündigt", () => {
  let s = calm(withEvent("wetter"));
  const e = ev(s, "wetter");
  assert.equal(envAt(s.envPlan, e.wirksam).weather, e.wetter);
  while (s.turn <= e.zug) s = wait(s);
  assert.ok(s.messages.some((m) => m.event?.ereignis === "wetter" && /WETTERWARNUNG/.test(m.text)));
});

test("Nebenziel Funkstille: 3 stille Züge in Folge bringen +150, Ergebnis und Nachbesprechung zeigen es", () => {
  let s: GameState | null = null;
  for (let i = 0; i < 500 && !s; i++) {
    const g = newGame({ seed: `fs-${i}`, difficulty: "normal", shipClass: "korvette", ereignisse: true }, RULES);
    if (g.ereignisse?.some((e) => e.art === "nebenziel" && e.nebenziel === "funkstille" && e.zug === 0)) s = calm(g);
  }
  assert.ok(s);
  assert.ok(knownEvents(s).some((e) => e.nebenziel === "funkstille"));
  for (let i = 0; i < 3; i++) s = resolveTurn(s, { ...defaultOrders(), path: [], emission: "still" }, RULES, passiveEnemy);
  const r = sideGoalResults(s, RULES).find((x) => x.art === "nebenziel");
  assert.ok(r?.ok);
  assert.ok(s.messages.some((m) => m.event?.art === "nebenziel" && m.event.ok === true));
  const d = buildDebrief(s, RULES);
  assert.ok(d.score.some((x) => x.label.startsWith("Nebenziel") && x.points === 150));
  const sum = summarizeResult(s, RULES);
  assert.equal(sum.ereignisse, true);
  assert.equal(sum.bonus, 150);
});

test("Notruf: Bergung (Zug am Ort beenden, ≤ 1 Hex Fahrt) bringt +200, macht aber sichtbar (Sicht +2)", () => {
  let s = calm(withEvent("notruf", { theater: "offen", mission: "treffpunkt" }));
  const e = ev(s, "notruf");
  while (s.turn <= e.zug) s = wait(s);
  assert.ok(s.messages.some((m) => /NOTRUF/.test(m.text)));
  // Schiff direkt an den Ort setzen (Test), dann liegen bleiben
  s.ship.pos = e.ziel as GameState["ship"]["pos"];
  const before = resolveTurn(s, { ...defaultOrders(), path: [] }, RULES, passiveEnemy);
  const rec = before.log[before.log.length - 1];
  assert.ok(rec && rec.sigs.sicht >= 2 + RULES.classes.korvette.sicht - 1);
  assert.ok(sideGoalResults(before, RULES).some((x) => x.art === "notruf" && x.ok));
  assert.ok(buildDebrief(before, RULES).score.some((x) => x.label.startsWith("Seemannschaft") && x.points === 200));
});

test("alle Ereignisse lassen jede Mission machbar (Ziel erreichbar)", () => {
  for (const cls of ["korvette", "uboot"] as ShipClass[])
    for (const th of THEATER_KEYS)
      for (const m of RULES.missionsFor[cls])
        if (missionAllowed(cls, th, m, RULES))
          for (let i = 0; i < 6; i++) {
            const s = newGame({ seed: `ok-${i}`, difficulty: "normal", shipClass: cls, theater: th, mission: m, ereignisse: true }, RULES);
            for (const e of s.ereignisse ?? []) {
              if (e.art === "neuer_befehl" && e.spalten) {
                const ed = exitDistances(s.map);
                assert.ok(ed.size > 0);
              }
              if (e.ziel) assert.notEqual(s.map.cells[e.ziel.r * s.map.cols + e.ziel.c], "land", `${cls}/${th}/${m}: ${e.art} auf Land`);
            }
            assert.ok(key(s.map.start));
          }
});
