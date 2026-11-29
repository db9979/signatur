// Jeder Ausrüstungsposten, den ein Schiff haben darf, muss auf der Ausrüstungsseite wählbar sein.
import { test } from "node:test";
import assert from "node:assert/strict";
import { equipKeysFor } from "../src/core.ts";
import { SHIP_GROUPS, SUB_GROUPS } from "../src/ausruestung-gruppen.ts";

for (const cls of ["korvette", "fregatte", "uboot"] as const) {
  test(`Ausrüstung ${cls}: alle Posten wählbar`, () => {
    const shown = (cls === "uboot" ? SUB_GROUPS : SHIP_GROUPS).flatMap((g) => g.keys);
    for (const k of equipKeysFor(cls)) assert.ok(shown.includes(k), `${k} fehlt auf der Ausrüstungsseite`);
  });
}
