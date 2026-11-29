// Kartenbeschriftungen: Mindestgröße auf dem Bildschirm und Lage im Kartenrand (src/components/karte/massstab.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LABEL_MIN_PX, atLeastPx, keepInside, labelWidth } from "../src/components/karte/massstab.ts";

test("Beschriftung nie unter 12 px, egal wie weit herausgezoomt", () => {
  for (const k of [1.2, 2, 2.9, 4, 8]) {
    const fs = atLeastPx(4.2, LABEL_MIN_PX, k);
    assert.ok(fs * k >= LABEL_MIN_PX - 1e-9, `k=${k}: ${fs * k} px`);
    assert.ok(fs >= 4.2);
  }
  assert.equal(atLeastPx(4.2, 12, 0), 4.2);
});

test("Beschriftung bleibt im Kartenrand", () => {
  const w = 230;
  const fs = 5;
  const t = "Treffpunkt ab Zug 10";
  const half = labelWidth(t, fs) / 2;
  assert.ok(keepInside(w - 2, t, fs, w) + half <= w);
  assert.ok(keepInside(1, t, fs, w) - half >= 0);
  assert.equal(keepInside(w / 2, t, fs, w), w / 2);
});
