import { test } from "node:test";
import assert from "node:assert/strict";
import type { FahrtErgebnis, GameState } from "../src/index.ts";
import {
  AWARDS,
  RULES,
  applyYard,
  awardsFor,
  berlinDate,
  bestValues,
  buildDebrief,
  campaignGame,
  campaignScore,
  chainBars,
  dailyConfig,
  dailyShareText,
  defaultOrders,
  defendSalvo,
  finishLeg,
  legDifficulty,
  newCampaign,
  newDailyGame,
  newGame,
  resolveTurn,
  statistics,
  summarizeResult,
  validateYard,
} from "../src/index.ts";

test("Tagesfahrt: Datum nach Europe/Berlin, feste Rotation, gleiche Fahrt für alle", () => {
  assert.equal(berlinDate(new Date("2026-11-29T22:59:00Z")), "2026-11-29");
  assert.equal(berlinDate(new Date("2026-11-29T23:01:00Z")), "2026-11-30"); // MEZ: UTC+1
  assert.equal(berlinDate(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
  assert.equal(berlinDate(new Date("2026-07-01T22:01:00Z")), "2026-07-02"); // MESZ: UTC+2
  const a = dailyConfig("2026-11-29");
  assert.deepEqual(dailyConfig("2026-11-29"), a);
  assert.equal(a.seed, "tag-2026-11-29");
  assert.equal(a.difficulty, "schwer"); // Sonntag
  assert.equal(dailyConfig("2026-11-30").difficulty, "leicht"); // Montag
  const classes = new Set([0, 1, 2].map((i) => dailyConfig(`2026-12-0${i + 1}`).shipClass));
  assert.equal(classes.size, 3, "Schiff wechselt täglich");
  for (let d = 1; d <= 28; d++) {
    const c = dailyConfig(`2027-02-${String(d).padStart(2, "0")}`);
    assert.ok(RULES.missionsFor[c.shipClass].includes(c.mission) && RULES.missionsAt[c.theater].includes(c.mission));
  }
  const g1 = newDailyGame("2026-11-29");
  assert.deepEqual(newDailyGame("2026-11-29"), g1);
  assert.equal(g1.daily, "2026-11-29");
  assert.throws(() => dailyConfig("29.11.2026"));
});

test("Tagesfahrt: Ergebnistext zum Teilen mit Kettenbalken", () => {
  let s = newDailyGame("2026-12-01");
  while (s.status === "laufend") s = resolveTurn(s, { ...defaultOrders(), speed: "schleich", depth: s.ship.cls === "uboot" ? "aufgetaucht" : undefined, emission: "frei" } as never);
  const d = buildDebrief(s);
  const t = dailyShareText(s, d);
  assert.match(t, /^Signatur 01\.12\. · /);
  assert.ok(t.includes(RULES.classes[s.ship.cls].name));
  assert.ok(t.includes(`Kette ${chainBars(s)}`));
  assert.equal(chainBars(s).length, s.log.length);
});

test("Feldzug: 4–6 Fahrten, steigende Schwierigkeit, Schaden bleibt, Werftpunkte, Endwertung, JSON", () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => legDifficulty(i, 5)), ["leicht", "leicht", "normal", "normal", "schwer"]);
  for (let i = 0; i < 10; i++) {
    const c = newCampaign({ seed: `c${i}`, shipClass: i % 2 ? "uboot" : "korvette" });
    assert.ok(c.legs.length >= RULES.campaign.minLegs && c.legs.length <= RULES.campaign.maxLegs);
    assert.ok(c.legs.every((l) => RULES.missionsFor[c.shipClass].includes(l.mission) && RULES.missionsAt[l.theater].includes(l.mission)));
  }
  let c = newCampaign({ seed: "fz", shipClass: "fregatte", legs: 5, equipment: ["ram", "abgas", "tkPlus"] });
  assert.equal(c.ship.decoys, RULES.classes.fregatte.decoys + RULES.equipment.tkPlus);
  let g = campaignGame(c);
  assert.deepEqual(g.ship.equipment, ["ram", "abgas", "tkPlus"]);
  assert.equal(g.equipped, true);
  g = structuredClone(g);
  g.ship.hull = 3;
  g.ship.decoys = 2;
  g.status = "zeit";
  c = finishLeg(c, g);
  assert.equal(c.index, 1);
  assert.equal(c.ship.hull, 3);
  assert.equal(c.yardPoints, RULES.campaign.points.base);
  assert.match(validateYard(c, { repair: 9 }) ?? "", /Werftpunkte|Schaden/);
  c = applyYard(c, { repair: 2, decoys: 1 });
  assert.equal(c.ship.hull, 5);
  assert.equal(c.ship.decoys, 3);
  assert.equal(c.yardPoints, 0);
  const g2 = campaignGame(c);
  assert.equal(g2.ship.hull, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(c)), c);
  const sunk = structuredClone(g2);
  sunk.status = "versenkt";
  sunk.ship.hull = 0;
  const end = finishLeg(c, sunk);
  assert.equal(end.status, "versenkt");
  const sc = campaignScore(end);
  assert.equal(sc.survived, false);
  assert.equal(sc.total, sc.legScore + sc.successes * RULES.campaign.bonus.perSuccess);
  assert.throws(() => campaignGame(end));
});

const base: FahrtErgebnis = {
  seed: "x", mission: "durchbruch", theater: "sund", shipClass: "korvette", difficulty: "normal", status: "durchbruch", success: true,
  turns: 7, turnsMax: 12, hull: 6, hullMax: 6, hits: 0, maxChain: 1, score: 900, rank: "Schatten", shotsFired: 0, defenseUsed: 0,
  allNight: true, mineHits: 0, escortHits: null, neverSurfaced: null, briefMissing: 1, briefMissingFound: 1,
};

test("Auszeichnungen: reine Prüffunktionen auf dem Fahrtergebnis", () => {
  const keys = (r: FahrtErgebnis) => awardsFor(r).map((a) => a.key).sort();
  // 0.6.0: gestuft (Schatten verdrängt Ohne einen Schuss und Unversehrt), höchstens 3 je Fahrt; Einführung keine
  assert.deepEqual(keys(base), ["nachtfahrt", "schatten", "spuernase"]);
  assert.deepEqual(keys({ ...base, maxChain: 2 }), ["nachtfahrt", "ohne-schuss", "spuernase"]);
  assert.deepEqual(keys({ ...base, intro: true }), []);
  assert.deepEqual(keys({ ...base, success: false, status: "versenkt", briefMissing: 0 }), []);
  assert.ok(keys({ ...base, shipClass: "uboot", neverSurfaced: true }).includes("tiefgang"));
  assert.ok(keys({ ...base, mission: "geleit", escortHits: 0 }).includes("hirte"));
  assert.ok(!keys({ ...base, mission: "geleit", escortHits: 1 }).includes("hirte"));
  assert.ok(keys({ ...base, mission: "minenluecke" }).includes("minenlotse"));
  assert.ok(!keys({ ...base, defenseUsed: 1 }).includes("ohne-schuss"));
  assert.ok(AWARDS.every((a) => typeof a.check === "function"));
});

test("Bestwerte und Statistik über eine Liste von Ergebnissen", () => {
  const list: FahrtErgebnis[] = [
    base,
    { ...base, score: 1000, turns: 9, maxChain: 2 },
    { ...base, success: false, status: "versenkt", score: 100, turns: 4 },
    { ...base, shipClass: "uboot", score: 500 },
  ];
  const b = bestValues(list);
  assert.deepEqual(b["korvette|normal|durchbruch"], { runs: 3, wins: 2, bestScore: 1000, fewestTurns: 7, lowestMaxChain: 1 });
  assert.equal(b["uboot|normal|durchbruch"]?.runs, 1);
  const st = statistics(list);
  assert.equal(st.runs, 4);
  assert.equal(st.wins, 3);
  assert.equal(st.sunk, 1);
  assert.equal(st.byShip.uboot?.wins, 1);
  assert.ok((st.awards.schatten ?? 0) >= 2);
});

test("Fahrtergebnis aus einer echten Fahrt; Spürnase misst eigene Aufklärung", () => {
  let s: GameState = newGame({ seed: "R1", difficulty: "normal", shipClass: "korvette", theater: "kueste" });
  while (s.status === "laufend") s = resolveTurn(s, { ...defaultOrders(), emission: "frei" });
  const r = summarizeResult(s);
  assert.equal(r.theater, "kueste");
  assert.equal(r.turns, s.log.length);
  assert.equal(r.briefMissing, s.briefErrors.filter((e) => e.kind === "fehlt").length);
  assert.ok(r.briefMissingFound <= r.briefMissing);
  assert.deepEqual(JSON.parse(JSON.stringify(r)), r);
});

test("Spielersicht: strukturierte Ereignisse und Angriffsdetails je Flugkörper", () => {
  let s = newGame({ seed: "Ev", difficulty: "schwer", shipClass: "korvette" });
  while (s.status === "laufend") s = resolveTurn(s, { ...defaultOrders(), emission: "frei", speed: s.log.length % 2 ? "marsch" : "schleich" });
  const evs = s.messages.filter((m) => m.event).map((m) => m.event!);
  assert.ok(evs.length > 0);
  assert.ok(evs.every((e) => typeof e.zug === "number" && typeof e.art === "string"));
  assert.ok(evs.some((e) => e.art === "peilung" || e.art === "verfolgung"));
  const peil = s.messages.find((m) => m.event?.art === "peilung");
  if (peil) assert.ok(peil.text.includes(String(Math.round(peil.event!.peilung!) % 360).padStart(3, "0")));
  const ship = { ...s.ship, flaFk: 8, decoys: 3 };
  const res = defendSalvo({ state: 9 }, ship, 4, "lang", 2, 3, RULES);
  assert.equal(res.missiles.length, 4);
  assert.equal(res.missiles.filter((m) => m.treffer).length, res.hits);
  for (const att of s.log.flatMap((t) => t.attacks).filter((a) => a.kind === "flugkoerper" && a.detail?.flugkoerper)) {
    assert.equal(att.detail!.treffer, att.hits);
    assert.equal(att.detail!.flugkoerper!.length, att.count);
  }
});
