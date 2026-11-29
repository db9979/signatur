// Fehlerberichte im Spiel (B): ohne Personenbezug, Gerätetyp grob, je Sitzung dedupliziert und gedrosselt.
import { test } from "node:test";
import assert from "node:assert/strict";

const gesendet: string[] = [];
(globalThis as Record<string, unknown>).window = { innerWidth: 390, matchMedia: () => ({ matches: true }), addEventListener: () => undefined };
(globalThis as Record<string, unknown>).history = { state: { sg: "play" } };
(globalThis as Record<string, unknown>).fetch = async (_u: string, o: { body: string }) => (gesendet.push(o.body), { ok: true });
const { bereinigen, berichtAus, geraet, melden, fehlerberichteZuruecksetzen } = await import("../src/fehlerbericht.ts");

test("Fehlerbericht: Stack ohne Adressen, Abfragen und Seeds; Gerät grob", () => {
  const e = new TypeError("x ist undefiniert bei kapitaen@example.org");
  e.stack = "TypeError: x\n    at f (https://signatur.example/assets/index-abc.js?seed=Kimm-77701234567890:1:2)";
  const b = berichtAus("fehler", e, { breite: 1440, finger: false, screen: "play" });
  assert.ok(b);
  assert.equal(b.message, "TypeError: x ist undefiniert bei [Anschrift]");
  assert.ok(!b.stack.includes("signatur.example") && !b.stack.includes("seed") && !b.stack.includes("Kimm"), b.stack);
  assert.equal(b.geraet, "pc");
  assert.equal(geraet(390, true), "handy");
  assert.equal(geraet(900, true), "tablet");
  assert.equal(bereinigen("Token a1b2c3d4e5f6g7h8i9", 100), "Token [Kennung]");
  assert.equal(berichtAus("fehler", "ResizeObserver loop limit exceeded", { breite: 1, finger: false, screen: "" }), null);
});

test("Fehlerbericht: gleicher Fehler einmal, höchstens 5 je Sitzung, nicht öfter als alle 2 s", () => {
  fehlerberichteZuruecksetzen();
  gesendet.length = 0;
  let t = 1_000_000;
  const a = new Error("A");
  assert.equal(melden("fehler", a, t), true);
  assert.equal(melden("fehler", new Error("B"), t + 100), false, "gedrosselt");
  assert.equal(melden("fehler", a, (t += 5000)), false, "dedupliziert");
  for (const m of ["B", "C", "D", "E", "F", "G"]) melden("versprechen", new Error(m), (t += 5000));
  assert.equal(gesendet.length, 5);
  const b = JSON.parse(gesendet[0] as string);
  assert.equal(b.screen, "play");
  assert.equal(b.geraet, "handy");
  assert.equal(b.quelle, "fehler");
});
