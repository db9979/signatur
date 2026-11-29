// Spieltest 0.6.0: Minen fair, tödlicher Treffer vollständig, Texte ohne Feldkoordinaten, Ränge, Auszeichnungen,
// eigenes Radar bei Stille, Kettensprung und „tastet“.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Message } from "../src/index.ts";
import {
  RULES,
  buildDebrief,
  chainJump,
  defaultOrders,
  missionText,
  newGame,
  orderText,
  passiveEnemy,
  resolveTurn,
  summarizeResult,
  sunkBy,
} from "../src/index.ts";
import { STRATEGIES } from "../sim/strategies.ts";

test("Lagebrief verschweigt und erfindet nie Minen (alle Schwierigkeiten, Stufe 2 und 3)", () => {
  for (let i = 0; i < 300; i++)
    for (const difficulty of ["normal", "schwer"] as const)
      for (const theater of ["sund", "kueste"] as const) {
        const s = newGame({ seed: `brief-${i}`, difficulty, shipClass: "korvette", theater }, RULES);
        assert.ok(s.briefErrors.every((e) => e.type !== "minenfeld"), `brief-${i} ${difficulty} ${theater}`);
      }
});

/** Fahrt bis zum ersten Minentreffer (Rennfahrer, viele Seeds). */
function mined(): GameState {
  const race = STRATEGIES["Rennfahrer"];
  assert.ok(race);
  for (let i = 0; i < 400; i++) {
    let s = newGame({ seed: `mine-${i}`, difficulty: "normal", shipClass: "korvette", theater: "kueste", mission: "minenluecke" }, RULES);
    while (s.status === "laufend") {
      s = resolveTurn(s, race(s, RULES), RULES);
      if (s.log[s.log.length - 1]?.attacks.some((a) => a.kind === "mine")) return s;
    }
  }
  throw new Error("kein Minentreffer");
}

test("Minentreffer: Schaden 3 im Detail, „Minen?“-Verdacht auf flache Nachbarfelder als Spielerwissen", () => {
  const s = mined();
  const rec = s.log[s.log.length - 1];
  const a = rec?.attacks.find((x) => x.kind === "mine");
  assert.ok(a?.detail);
  assert.equal(a.detail.schaden, RULES.damage.mine);
  assert.equal(RULES.damage.mine, 3);
  if (s.status !== "versenkt") {
    const sus = s.marks.filter((m) => m.verdacht);
    assert.ok(sus.every((m) => m.label === "Minen?" && m.source === "mine" && s.map.cells[m.pos.r * s.map.cols + m.pos.c] === "flach"));
    if (sus.length) assert.ok(s.messages.some((m) => m.event?.art === "mine" && m.event.quelle === "Minenverdacht" && m.event.hex));
  }
});

test("Versenkender Zug: Angriff im letzten Logeintrag, Meldungen mit event, versenktDurch in Debrief und Ergebnis", () => {
  const race = STRATEGIES["Rennfahrer"];
  assert.ok(race);
  let found = false;
  for (let i = 0; i < 60 && !found; i++) {
    let s = newGame({ seed: `sink-${i}`, difficulty: "schwer", shipClass: "korvette" }, RULES);
    while (s.status === "laufend") s = resolveTurn(s, race(s, RULES), RULES);
    if (s.status !== "versenkt") continue;
    found = true;
    const last = s.log[s.log.length - 1];
    assert.ok(last?.attacks.some((a) => a.hits > 0));
    const msgs = s.messages.filter((m: Message) => m.turn === last?.turn && m.level === "gefahr");
    assert.ok(msgs.length && msgs.every((m) => m.event), "alle Gefahr-Meldungen des letzten Zugs mit event");
    const sb = sunkBy(s);
    assert.ok(sb && sb.zug === last?.turn && sb.quelle.length > 2);
    assert.deepEqual(buildDebrief(s, RULES).versenktDurch, sb);
    assert.deepEqual(summarizeResult(s, RULES).versenktDurch, sb);
  }
  assert.ok(found);
});

test("Rang „Zu spät“ bei Zeitablauf; Einzahl in der Wertung", () => {
  let s = newGame({ seed: "spaet", difficulty: "leicht", shipClass: "korvette" }, RULES);
  while (s.status === "laufend") s = resolveTurn(s, { ...defaultOrders(), path: [] }, RULES, passiveEnemy);
  assert.equal(s.status, "zeit");
  const d = buildDebrief(s, RULES);
  assert.equal(d.rank, "Zu spät");
  assert.ok(d.score.every((x) => !/^1 Züge/.test(x.label)));
});

test("Auftragstexte ohne Feldkoordinaten; U-Boot-Lagebrief ohne Bordgeschütz", () => {
  for (const mission of ["lauschposten", "minenluecke"] as const) {
    const s = newGame({ seed: "txt", difficulty: "normal", shipClass: "korvette", theater: "kueste", mission }, RULES);
    assert.doesNotMatch(missionText(s, RULES), /Feld \d/);
    assert.match(missionText(s, RULES), /Peilung \d{3}, \d+ Hex/);
    assert.ok(s.brief.every((l) => !/Feld \d+,\d+/.test(l)));
    assert.doesNotMatch(orderText(s, RULES).auftrag, /Feld \d/);
  }
  for (let i = 0; i < 30; i++) {
    const u = newGame({ seed: `ub-${i}`, difficulty: "schwer", shipClass: "uboot", theater: "kueste" }, RULES);
    assert.ok(u.brief.every((l) => !l.includes("Bordgeschütz")));
  }
});

test("Abstrahlung still: keine Meldung „Eigenes Radar“ (auch nicht auf demselben Feld)", () => {
  let s = newGame({ seed: "radar-still", difficulty: "normal", shipClass: "korvette", theater: "offen", mission: "abschuetteln" }, RULES);
  for (let i = 0; i < 5 && s.status === "laufend"; i++) s = resolveTurn(s, { ...defaultOrders(), path: [], emission: "still", speed: "schleich" }, RULES);
  assert.ok(s.messages.every((m) => !m.text.startsWith("Eigenes Radar")));
});

test("ESM ohne Kontakt ist „tastet“; Kettensprung um 2 wird erklärt", () => {
  let s = newGame({ seed: "tastet", difficulty: "normal", shipClass: "korvette" }, RULES);
  for (let i = 0; i < 4 && s.status === "laufend"; i++) s = resolveTurn(s, { ...defaultOrders(), path: [] }, RULES);
  const esm = s.messages.filter((m) => m.text.startsWith("ESM: Radar") && m.text.endsWith("tastet."));
  assert.ok(esm.every((m) => m.event?.art === "tastet"));
  const side = { id: "kueste", chain: 3, maxChain: 3, report: null, track: null, assigned: null };
  const pst = s.threats.find((t) => t.type === "peilstation");
  assert.ok(pst);
  const c = { turn: 3, threatId: pst.id, type: pst.type, side: "kueste", sig: "abstrahlung" as const, value: 6, dist: 4, need: 7, prob: 0.6, roll: 9, hit: true, aspect: null, causes: [] };
  const m = chainJump(side, 0, 3, [c], s.threats, 3, RULES);
  assert.ok(m && m.event?.art === "kettensprung" && m.event.kette === 3);
  assert.match(m.text, /springt von unbekannt auf Melden – Meldung von Peilstation, den du nicht hören konntest/);
  assert.equal(chainJump(side, 1, 2, [c], s.threats, 3, RULES), null);
});

test("Einführung: keine Auszeichnungen, nicht in der Statistik", () => {
  const s = newGame({ seed: "intro", difficulty: "leicht", shipClass: "korvette", intro: true }, RULES);
  s.status = "durchbruch";
  const r = summarizeResult(s, RULES);
  assert.equal(r.intro, true);
});
