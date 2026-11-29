// Kurze Einführungen und „Was ist neu“: Texte (3–5 Schritte), Auslöser je Fahrt und Partie, gespeicherter Stand,
// Abgleich (vereinigen) und Auswahl der Neu-Einträge seit der zuletzt gesehenen Version.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState } from "../src/core.ts";
import { RULES, applyEquipment, newGame } from "../src/core.ts";
import { SYNC_KEYS } from "../src/konto/abgleich.ts";
import { EINFUEHRUNGEN_KEY, KURZ, KURZ_KEYS, markiere, offen, parseStand, partieAusloeser, soloAusloeser, unionStand } from "../src/einfuehrungen.ts";
import { NEU, neuBis, neuSeit, neuerAls, startVersion } from "../src/neu.ts";

test("jede kurze Einführung hat 3–5 Schritte mit Titel und Text", () => {
  assert.equal(KURZ_KEYS.length, 9);
  for (const k of KURZ_KEYS) {
    const n = KURZ[k].schritte.length;
    assert.ok(n >= 3 && n <= 5, `${k}: ${n} Schritte`);
    for (const s of KURZ[k].schritte) assert.ok(s.title && s.text.length > 20, `${k}: ${s.title}`);
  }
});

test("Abgleich: Schlüssel angemeldet, vereinigt gesehen und nimmt die neuere Version", () => {
  const k = SYNC_KEYS.find((x) => x.key === "einfuehrungen");
  assert.ok(k);
  assert.equal(k.storage, EINFUEHRUNGEN_KEY);
  assert.equal(k.merge, "vereinigen");
  const u = unionStand({ gesehen: { uboot: 5, waffen: 9 }, neu: "0.8.0" }, { gesehen: { waffen: 3, feldzug: 7 }, neu: "0.8.1" });
  assert.deepEqual(u, { gesehen: { uboot: 5, waffen: 3, feldzug: 7 }, neu: "0.8.1" });
  assert.equal(unionStand({ gesehen: {}, neu: "0.10.0" }, { gesehen: {}, neu: "0.9.9" }).neu, "0.10.0");
});

test("parseStand verwirft Fremdes", () => {
  assert.deepEqual(parseStand({ gesehen: { uboot: 1, quatsch: 2, waffen: "x" }, neu: "abc" }), { gesehen: { uboot: 1 } });
  assert.deepEqual(parseStand(null), { gesehen: {} });
  assert.deepEqual(parseStand([1]), { gesehen: {} });
});

test("markiere merkt den ersten Zeitpunkt, offen filtert Gesehenes", () => {
  let s = markiere({ gesehen: {} }, "schnell", 10);
  s = markiere(s, "schnell", 20);
  assert.equal(s.gesehen.schnell, 10);
  assert.deepEqual(offen(s, ["schnell", "uboot"]), ["uboot"]);
});

const fahrt = (o: Parameters<typeof newGame>[0], equip: string[] = []): GameState => applyEquipment(newGame(o, RULES), equip as never, RULES);

test("soloAusloeser: Schnellfahrt, U-Boot, gewählte Waffen; nicht vor dem Auslaufen und nicht in der Einführung", () => {
  const roh = newGame({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette", mode: "schnell" }, RULES);
  assert.deepEqual(soloAusloeser(roh), [], "vor dem Auslaufen nichts");
  assert.deepEqual(soloAusloeser(fahrt({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette", mode: "schnell" })), ["schnell"]);
  assert.ok(soloAusloeser(fahrt({ seed: "Kimm-146", difficulty: "normal", shipClass: "uboot" })).includes("uboot"));
  assert.ok(soloAusloeser(fahrt({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette" }, ["seeziel"])).includes("waffen"));
  assert.deepEqual(soloAusloeser(fahrt({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette", intro: true })), []);
  assert.deepEqual(soloAusloeser(null), []);
});

test("soloAusloeser: Ereignisse erst, wenn eines angekündigt ist", () => {
  const g = fahrt({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette" });
  const mit: GameState = { ...g, ereignisse: [{ id: "e1", art: "wetter", zug: 3, wirksam: 5, bekannt: true, stand: "geplant", titel: "Wetter" }] };
  assert.ok(!soloAusloeser({ ...mit, ereignisse: [{ ...mit.ereignisse![0]!, bekannt: false }] }).includes("ereignisse"));
  assert.ok(soloAusloeser(mit).includes("ereignisse"));
});

test("partieAusloeser je Art und Rolle", () => {
  assert.equal(partieAusloeser("jagd", "jaeger"), "jaeger");
  assert.equal(partieAusloeser("jagd", "gejagter"), "gejagter");
  assert.equal(partieAusloeser("ujagd", "jaeger"), "ujagd");
  assert.equal(partieAusloeser("ujagd", "gejagter"), "ujagd");
  assert.equal(partieAusloeser("gemeinsam", "partner"), "gemeinsam");
  assert.equal(partieAusloeser("jagd", "partner"), null);
});

test("neuerAls vergleicht Versionen numerisch", () => {
  assert.ok(neuerAls("0.10.0", "0.9.9"));
  assert.ok(neuerAls("0.8.1", "0.8.0"));
  assert.ok(!neuerAls("0.8.0", "0.8.0"));
  assert.ok(!neuerAls("0.7.9", "0.8.0"));
});

test("neuSeit: nur Einträge nach der gesehenen bis zur laufenden Version, neueste zuerst; Erstinstallation nichts", () => {
  const v = (l: { version: string }[]) => l.map((e) => e.version);
  assert.deepEqual(v(neuSeit("0.7.0", "0.8.0")), ["0.8.0", "0.7.2", "0.7.1"]);
  assert.deepEqual(v(neuSeit("0.8.0", "0.8.0")), []);
  assert.deepEqual(v(neuSeit("0.8.0", "0.8.1")), ["0.8.1"]);
  assert.deepEqual(v(neuSeit(undefined, "0.8.1")), []);
  assert.deepEqual(v(neuBis("0.8.0", 2)), ["0.8.0", "0.7.2"]);
});

test("startVersion: alte Spieldaten zählen ab 0.8.0, Erstinstallation ab der laufenden Version", () => {
  assert.equal(startVersion(true, "0.8.1"), "0.8.0");
  assert.equal(startVersion(false, "0.8.1"), "0.8.1");
  assert.equal(startVersion(true, "0.8.0"), "0.8.0");
});

test("NEU: Versionen eindeutig, absteigend, je höchstens vier verständliche Punkte", () => {
  const vs = NEU.map((e) => e.version);
  assert.equal(new Set(vs).size, vs.length);
  for (let i = 1; i < NEU.length; i++) assert.ok(neuerAls(NEU[i - 1]!.version, NEU[i]!.version));
  for (const e of NEU) assert.ok(e.punkte.length >= 1 && e.punkte.length <= 4 && e.titel);
});
