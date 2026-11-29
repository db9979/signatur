// Waffenbefehle des Gejagten in Partien: werden angenommen und geprüft, Minen legen bleibt dem U-Boot vorbehalten.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOrders } from "../src/partien/eingabe.ts";

const basis = { path: [], speed: "marsch", emission: "frei", refBearing: null, irSuppression: false, darken: false, degauss: false, fightFire: false, jam: false, heli: false, gunTarget: null };

test("Partie: Waffenbefehl wird übernommen", () => {
  const o = parseOrders({ ...basis, waffe: { art: "fla", ziel: "a1" } });
  assert.deepEqual(o.waffe, { art: "fla", ziel: "a1" });
  assert.equal(parseOrders(basis).waffe, undefined);
});

test("Partie: unbekannte Waffe und Minen legen werden abgewiesen", () => {
  assert.throws(() => parseOrders({ ...basis, waffe: { art: "mine" } }));
  assert.throws(() => parseOrders({ ...basis, waffe: { art: "rakete" } }));
  assert.throws(() => parseOrders({ ...basis, waffe: "fla" }));
});
