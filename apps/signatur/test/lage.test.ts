// Spielerwissen: Kette aus Meldungen, Rückmeldung, Risiko, Warnungen – ohne die wahre Lage zu lesen.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Message, PlayerEvent } from "../src/core.ts";
import { RULES, applyEquipment, defaultOrders, exitDistances, key, movePaths, newGame, resolveTurn } from "../src/core.ts";
import { knownChains } from "../src/lage/wissen.ts";
import { turnFeedback } from "../src/lage/rueckmeldung.ts";
import { riskPreview, riskLevel } from "../src/lage/risiko.ts";
import { warnings, highlightHexes } from "../src/lage/hilfe.ts";
import { parseAttack } from "../src/lage/angriff.ts";

const msg = (turn: number, text: string, event?: PlayerEvent): Message => ({ turn, level: "info", text, ...(event ? { event } : {}) });

test("Kette aus Ereignissen: Verfolgen, dann Melden, dann ohne Meldung vermutet fallend", () => {
  const messages = [
    msg(1, "ESM: Radar auf 030 tastet.", { art: "peilung", zug: 1, quelle: "Radar", peilung: 30 }),
    msg(2, "GEFAHR: Radar auf 031 schaltet auf Verfolgung.", { art: "verfolgung", zug: 2, quelle: "Radar", peilung: 31 }),
    msg(3, "VORSICHT: Funkspruch abgefangen – jemand meldet ein Schiff in deinem Seegebiet.", { art: "funkspruch", zug: 3 }),
  ];
  const s = { messages, marks: [], turn: 5 };
  const k3 = knownChains(s, 3)[0];
  assert.equal(k3?.stage, 3);
  assert.equal(k3?.sure, true);
  assert.equal(k3?.bearing, 31);
  const k4 = knownChains(s, 4)[0];
  assert.equal(k4?.stage, 2);
  assert.equal(k4?.sure, false);
});

test("Meldungstexte ohne Ereignis zählen nicht (kein Regex auf Texte)", () => {
  const k = knownChains({ messages: [msg(1, "GEFAHR: Radar auf 031 schaltet auf Verfolgung.")], marks: [], turn: 2 });
  assert.equal(k[0]?.stage, 0);
});

test("Haken schlagen begrenzt die vermutete Kette, Anflug lässt die Feuerlösung stehen", () => {
  const s = {
    messages: [
      msg(1, "GEFAHR: Feuerleitradar auf 100 – Feuerlösung!", { art: "feuerleitung", zug: 1, quelle: "Feuerleitung", peilung: 100 }),
      msg(2, "ANFLUG! 4 Flugkörper (Batterie), Peilung 100.", { art: "anflug", zug: 2, quelle: "Flugkörperbatterie", peilung: 100 }),
      msg(4, "Haken geschlagen: Meldung ungültig, Kette fällt auf Verfolgen.", { art: "kette", zug: 4, kette: 2 }),
    ],
    marks: [],
    turn: 5,
  };
  assert.equal(knownChains(s, 2)[0]?.level, "anflug");
  assert.equal(knownChains(s, 3)[0]?.stage, 4);
  assert.equal(knownChains(s, 4)[0]?.stage, 2);
});

test("Torpedo eines U-Boots zählt zur U-Boot-Seite, U-Jagd-Torpedo zur Küste", () => {
  const k = knownChains({ messages: [msg(1, "TORPEDO! Peilung 200.", { art: "torpedo", zug: 1, quelle: "U-Boot", peilung: 200 })], marks: [], turn: 2 });
  assert.equal(k[1]?.stage, 5);
  assert.equal(k[0]?.stage, 0);
  const j = knownChains({ messages: [msg(1, "LEICHTTORPEDO!", { art: "torpedo", zug: 1, quelle: "U-Jagd-Hubschrauber", peilung: 90 })], marks: [], turn: 2 });
  assert.equal(j[0]?.stage, 5);
});

test("Abschütteln beginnt mit bekannter Kette 2", () => {
  const k = knownChains({ messages: [], marks: [], turn: 1, mission: "abschuetteln" });
  assert.equal(k[0]?.stage, RULES.missions.abschuetteln.startChain);
});

test("Angriff wird aus dem strukturierten Detail gelesen", () => {
  const a = parseAttack(
    {
      turn: 3,
      by: "batterie-4",
      kind: "flugkoerper",
      count: 4,
      hits: 1,
      lines: ["ANFLUG! …"],
      detail: {
        anzahl: 4,
        warnzeit: "lang",
        flugkoerper: [
          { fla: true, tk: null, ciws: null, treffer: false },
          { fla: false, tk: true, ciws: null, treffer: false },
          { fla: false, tk: true, ciws: null, treffer: false },
          { fla: null, tk: false, ciws: true, treffer: false },
        ],
        treffer: 1,
        schaden: 2,
        ziel: "schiff",
      },
    },
    12,
  );
  assert.deepEqual([a.bearing, a.decoyFooled, a.ciwsKilled, a.flaFired, a.flaKilled, a.hits, a.damage, a.warning], [12, 2, 1, 3, 1, 1, 2, "lang"]);
});

function play(seed: string, turns: number): GameState {
  let s = applyEquipment(newGame({ seed, difficulty: "normal", shipClass: "korvette" }, RULES), ["ram"], RULES);
  const ex = exitDistances(s.map);
  for (let t = 0; t < turns && s.status === "laufend"; t++) {
    const o = { ...defaultOrders(), speed: "schleich" as const };
    let best: string | null = null;
    const paths = movePaths(s, o.speed, RULES);
    for (const k of paths.keys()) if (best === null || (ex.get(k) ?? 99) < (ex.get(best) ?? 99)) best = k;
    s = resolveTurn(s, { ...o, path: best ? (paths.get(best) ?? []) : [] }, RULES);
  }
  return s;
}

test("Rückmeldung nennt nach jedem Zug etwas und liest die wahre Kette nicht", () => {
  const s = play("Kimm-146", 4);
  const fb = turnFeedback(s);
  assert.ok(fb && fb.lines.length > 0);
  // Gleiche Rückmeldung, auch wenn die wahre Lage verfälscht wird
  const fake: GameState = structuredClone(s);
  for (const side of fake.sides) side.chain = 5;
  for (const r of fake.log) {
    r.chains = {};
    r.contacts = [];
    r.views = {};
  }
  fake.threats = [];
  assert.deepEqual(turnFeedback(fake), fb);
  assert.deepEqual(knownChains(fake), knownChains(s));
});

test("Risiko-Vorschau: Still senkt das Risiko gegenüber Frei", () => {
  const s = play("Kimm-146", 2);
  const frei = riskPreview(s, { ...defaultOrders(), emission: "frei", speed: "aeusserste" });
  const still = riskPreview(s, { ...defaultOrders(), emission: "still", speed: "schleich" });
  const sum = (l: { prob: number }[]) => l.reduce((a, r) => a + r.prob, 0);
  assert.ok(sum(still) <= sum(frei));
  assert.equal(riskLevel(0), "keins");
  assert.equal(riskLevel(0.6), "hoch");
});

test("Warnungen bieten passende Gegenmittel an, Haken-Felder liegen weit vom Kurs", () => {
  const s = play("Kimm-146", 3);
  const known = [{ side: "kueste" as const, name: "Küste", stage: 3, sure: true, lastSeen: 2, bearing: 40, evidence: [], level: "gefahr" as const, soft: false, jump: null }];
  const w = warnings(s, known, defaultOrders());
  const report = w.find((x) => x.id === "kueste-meldung");
  assert.ok(report);
  assert.ok(report.helps.some((h) => h.highlight === "haken"));
  const paths = movePaths(s, "marsch", RULES);
  for (const k of highlightHexes(s, paths, "haken")) assert.ok((paths.get(k)?.length ?? 0) >= 2, key({ c: 0, r: 0 }));
});
