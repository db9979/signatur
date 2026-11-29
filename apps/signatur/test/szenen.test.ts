// Feste Startwerte (src/szenen.ts) zeigen noch, was Einführung und Durchspieltest von ihnen erwarten – gespielt wie
// die Durchspieltests (Feld mit kürzestem Wasserweg zum Ausgang).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState } from "../src/core.ts";
import { RULES, applyEquipment, defaultOrders, newGame } from "../src/core.ts";
import { ANFLUG_SEED, FAHRT_SEED, INTRO_EQUIP, INTRO_SEED } from "../src/szenen.ts";
import { knownChains } from "../src/lage/wissen.ts";
import { warnings } from "../src/lage/hilfe.ts";
import { step } from "./politik.ts";

test("Einführung: nach dem ersten Zug tastet ein Sensor, eine Warnung erscheint, kein Treffer", () => {
  let s = applyEquipment(newGame({ seed: INTRO_SEED, difficulty: "leicht", shipClass: "korvette" }, RULES), INTRO_EQUIP, RULES);
  s = step(s, defaultOrders());
  const known = knownChains(s);
  assert.equal(s.status, "laufend");
  assert.equal(known[0]?.stage, 1, "Küste soll nach Zug 1 tasten (Vorsicht)");
  assert.ok(warnings(s, known, defaultOrders()).length > 0, "keine Warnung nach dem ersten Zug");
  assert.equal(s.ship.hits, 0);
});

test("Anflug-Szene: nachts Flugkörperanflug auf das Schiff mit Abwehr, vorher kein Angriff, Schiff schwimmt danach", () => {
  let s: GameState = applyEquipment(newGame({ seed: ANFLUG_SEED, difficulty: "normal", shipClass: "fregatte" }, RULES), ["flaPlus", "tkPlus", "ram", "abgas"], RULES);
  let found = 0;
  for (let t = 1; t <= 12 && s.status === "laufend" && !found; t++) {
    const night = s.night;
    s = step(s, { ...defaultOrders(), speed: "aeusserste", emission: "frei" });
    const atk = s.log[s.log.length - 1]?.attacks.filter((a) => a.by !== "spieler") ?? [];
    if (!atk.length) continue;
    const a = atk[0];
    assert.equal(a?.kind, "flugkoerper");
    assert.equal(a?.detail?.ziel, "schiff");
    assert.ok(!a?.detail?.fehlziel);
    assert.ok(night, "Anflug soll nachts kommen");
    assert.equal(s.status, "laufend", "nach dem Anflug muss die Fahrt weitergehen (sonst keine Animation)");
    assert.ok((a?.detail?.flugkoerper ?? []).some((m) => m.fla !== null || m.tk !== null), "Abwehr nicht im Einsatz");
    found = t;
  }
  assert.ok(found >= 3, `kein Anflug ab Zug 3 (gefunden: ${found})`);
});

test("Durchspiel-Startwert: Dunst beim Auslaufen, Überreichweite später, ein Lagebrief-Fehler, Warnungen unterwegs", () => {
  let s = applyEquipment(newGame({ seed: FAHRT_SEED, difficulty: "normal", shipClass: "korvette" }, RULES), ["ram", "entmag", "heli", "tkPlus", "schlepptk"], RULES);
  assert.equal(s.weather, "dunst");
  assert.equal(s.briefErrors.length, 1);
  let ducting = false;
  let warned = false;
  for (let t = 1; t <= 12 && s.status === "laufend"; t++) {
    if (s.weather === "ducting") ducting = true;
    s = step(s, { ...defaultOrders(), speed: "marsch", emission: "still", heli: t === 2, degauss: true, fightFire: s.ship.fire });
    if (warnings(s, knownChains(s), defaultOrders()).length) warned = true;
  }
  assert.ok(ducting, "keine Überreichweite");
  assert.ok(warned, "keine Warnung in der ganzen Fahrt");
});
