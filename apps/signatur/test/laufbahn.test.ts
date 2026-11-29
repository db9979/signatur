// Laufbahn im Browser: Sperrhinweise („ab Kapitänleutnant“), Anmeldung für den Kontenabgleich, gespeicherter
// Schalter und Erfahrung vor/nach einer Fahrt (Beförderung).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { FahrtErgebnis } from "../src/core.ts";
import { RULES, careerFrom, rankOf } from "../src/core.ts";
import { SYNC_KEYS } from "../src/konto/abgleich.ts";
import { LAUFBAHN_KEY, careerGain, fmtXp, loadLaufbahn, parseLaufbahn, saveLaufbahn } from "../src/laufbahn.ts";
import { lockHint, unlockRank } from "../src/components/laufbahn/sperre.ts";
import { newAt, rideLabel } from "../src/components/laufbahn/texte.ts";

const ride = (over: Partial<FahrtErgebnis> = {}): FahrtErgebnis =>
  ({
    seed: "t",
    shipClass: "korvette",
    theater: "sund",
    mission: "durchbruch",
    difficulty: "normal",
    status: "durchbruch",
    success: true,
    score: 1000,
    turns: 10,
    turnsMax: 12,
    ...over,
  }) as FahrtErgebnis;

const at = (i: number) => ({ rank: rankOf(RULES.laufbahn.ranks[i]?.xp ?? 0, RULES) });

test("lockHint: gesperrt mit Dienstgrad, offen ohne Hinweis, „Alles freischalten“ hebt auf", () => {
  const neu = at(0);
  assert.equal(lockHint(neu, { ship: "korvette" }), null);
  assert.equal(lockHint(neu, { ship: "fregatte" }), "ab Kapitänleutnant");
  assert.equal(lockHint(neu, { theater: "fjord" }), "ab Leutnant zur See");
  assert.equal(lockHint(neu, { mission: "geleit" }), "ab Korvettenkapitän");
  assert.equal(lockHint(neu, { difficulty: "schwer" }), "ab Leutnant zur See");
  assert.equal(lockHint(neu, { mode: "feldzug" }), "ab Korvettenkapitän");
  assert.equal(lockHint(neu, { mode: "tagesfahrt" }), null);
  assert.equal(lockHint(neu, { mode: "schnell" }), null);
  assert.equal(lockHint(neu, { ship: "uboot" }, { allesFreischalten: true }), null);
  // U-Boot: Sund ab Fregattenkapitän, Küste erst ab Kapitän zur See
  assert.equal(lockHint(neu, { theater: "sund", ship: "uboot" }), "ab Fregattenkapitän");
  assert.equal(lockHint(at(4), { theater: "sund", ship: "uboot" }), null);
  assert.equal(lockHint(at(4), { theater: "kueste", ship: "uboot" }), "ab Kapitän zur See");
  assert.equal(lockHint(at(2), { ship: "fregatte" }), null);
  assert.equal(unlockRank({ mission: "abschuetteln" }), 5);
});

test("Laufbahn ist für den Kontenabgleich angemeldet (neuerer Stand gewinnt)", () => {
  const k = SYNC_KEYS.find((x) => x.key === "laufbahn");
  assert.ok(k, "Schlüssel „laufbahn“ fehlt");
  assert.equal(k.storage, LAUFBAHN_KEY);
  assert.equal(k.storage, "signatur.laufbahn.v1");
  assert.equal(k.merge, "neuer");
  assert.equal(k.label, "Laufbahn");
});

test("gespeicherter Schalter: prüfen, speichern, laden", () => {
  assert.deepEqual(parseLaufbahn(null), { allesFreischalten: false });
  assert.deepEqual(parseLaufbahn({ allesFreischalten: "ja", gesehenRang: -2 }), { allesFreischalten: false });
  assert.deepEqual(parseLaufbahn({ allesFreischalten: true, gesehenRang: 3 }), { allesFreischalten: true, gesehenRang: 3 });
  const mem = new Map<string, string>();
  const g = globalThis as { localStorage?: unknown };
  const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  });
  try {
    assert.equal(loadLaufbahn().allesFreischalten, false);
    saveLaufbahn({ allesFreischalten: true, gesehenRang: 1 });
    assert.equal(mem.get(LAUFBAHN_KEY), JSON.stringify({ allesFreischalten: true, gesehenRang: 1 }));
    assert.deepEqual(loadLaufbahn(), { allesFreischalten: true, gesehenRang: 1 });
  } finally {
    if (before) Object.defineProperty(globalThis, "localStorage", before);
    else delete g.localStorage;
  }
});

test("Erfahrung vor/nach einer Fahrt: Gewinn, Erstbestanden-Zuschläge, Beförderung", () => {
  // Erste Fahrt: Punkte + 3 × 200 (Mission, Schauplatz, Schiff erstmals bestanden)
  const list = [ride({ score: 1200 })];
  const g1 = careerGain(list, 0);
  assert.ok(g1);
  assert.equal(g1.xp, 1200 + 3 * RULES.laufbahn.firstBonus);
  assert.equal(g1.before.xp, 0);
  assert.equal(g1.after.xp, g1.xp);
  assert.equal(g1.promoted, null);
  // Zweite Fahrt über die Schwelle Leutnant zur See (2 500): keine Erstzuschläge mehr, Beförderung
  list.push(ride({ score: 900 }));
  const g2 = careerGain(list, 1);
  assert.ok(g2);
  assert.equal(g2.xp, 900);
  assert.equal(g2.before.rank.index, 0);
  assert.equal(g2.promoted?.name, "Leutnant zur See");
  assert.equal(g2.after.xp, careerFrom(list).xp);
  // Gesperrt gespielt (Fregatte als Leutnant): keine Erfahrung
  list.push(ride({ shipClass: "fregatte", score: 5000 }));
  const g3 = careerGain(list, 2);
  assert.ok(g3);
  assert.equal(g3.locked, true);
  assert.equal(g3.xp, 0);
  assert.equal(careerGain(list, 7), null);
  assert.equal(careerGain(list, -1), null);
});

test("Texte: Freischaltungen je Dienstgrad, vorgeschlagene Fahrt, Tausender", () => {
  assert.deepEqual(newAt(2), ["Fregatte", "Küste", "Minenlücke"]);
  assert.ok(newAt(4).includes("U-Boot (zunächst Sund und Fjord)"));
  assert.ok(newAt(5).includes("U-Boot überall"));
  assert.ok(newAt(6).includes("Auszeichnung und eigenes Abzeichen"));
  assert.equal(rideLabel({ shipClass: "korvette", theater: "sund", mission: "durchbruch", difficulty: "leicht", mode: "normal", art: "neu", grund: "" }), "Durchbruch · Sund · Korvette · Leicht");
  assert.equal(fmtXp(2300), "2 300");
  assert.equal(fmtXp(55000), "55 000");
});
