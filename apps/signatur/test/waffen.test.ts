// Waffen in der Oberfläche (REGELN 21): Spielerwissen aus den neuen Meldungen, „Was hilft jetzt?“ mit Waffen.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Message, PlayerEvent } from "../src/core.ts";
import { RULES, allHexes, applyEquipment, dist, hasLos, isWater, newGame } from "../src/core.ts";
import { knownChains } from "../src/lage/wissen.ts";
import { waffenPatch, warnings } from "../src/lage/hilfe.ts";
import { eigeneSchuesse } from "../src/lage/angriff.ts";

const msg = (turn: number, text: string, event?: PlayerEvent): Message => ({ turn, level: "info", text, ...(event ? { event } : {}) });

test("Verrat durch eigenen Schuss hebt die vermutete Kette der Küste; versenktes U-Boot löscht seine", () => {
  const messages = [
    msg(1, "Abschuss verrät dich", { art: "verrat", zug: 1, kette: 3, waffe: "seeziel", quelle: "Seezielflugkörper" }),
    msg(1, "Torpedo", { art: "torpedo", zug: 1, quelle: "U-Boot" }),
    msg(2, "Leichttorpedo: Treffer", { art: "eigener_schuss", zug: 2, ok: true, waffe: "ujagd", quelle: "Leichttorpedo" }),
  ];
  const k1 = knownChains({ messages, marks: [], turn: 3 }, 1);
  assert.equal(k1.find((k) => k.side === "kueste")?.stage, 3);
  assert.equal(k1.find((k) => k.side === "uboot")?.stage, 5);
  const k2 = knownChains({ messages, marks: [], turn: 3 }, 2);
  assert.equal(k2.find((k) => k.side === "uboot")?.stage, 0);
});

test("Waffen-Patch: eine Waffe je Zug, Luftabwehr schaltet auf Frei", () => {
  assert.deepEqual(waffenPatch("fla", "m1"), { waffe: { art: "fla", ziel: "m1" }, gunTarget: null, torpedoTarget: null, emission: "frei" });
  assert.equal(waffenPatch("seeziel", "m2").emission, undefined);
});

test("„Du wurdest gemeldet“ bietet die Luftabwehr auf einen georteten Aufklärer an – mit Preis", () => {
  const s: GameState = structuredClone(applyEquipment(newGame({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette" }), [], RULES));
  const pos = allHexes(s.map).find((h) => isWater(s.map, h) && dist(h, s.ship.pos) === 2 && hasLos(s.map, s.ship.pos, h)) as GameState["ship"]["pos"];
  s.threats.push({ id: "a1", type: "aufklaerer", side: "kueste", pos, alive: true, ammo: 0, active: true, dir: 1, row: pos.r });
  s.marks.push({ id: "sicht-a1-1", kind: "aufklaerer", label: "Seefernaufklärer", pos, source: "sicht", turn: 1, threatId: "a1" });
  s.turn = 2;
  s.messages.push(msg(1, "VORSICHT: Funkspruch abgefangen", { art: "funkspruch", zug: 1 }));
  const w = warnings(s, knownChains(s), { ...s.log[0]?.orders, path: [], speed: "marsch", emission: "still", refBearing: null, irSuppression: false, darken: false, degauss: false, fightFire: false, jam: false, heli: false, gunTarget: null });
  const help = w.find((x) => x.id === "kueste-meldung")?.helps.find((h) => h.id.startsWith("waffe-fla"));
  assert.ok(help, "Luftabwehr fehlt in „Was hilft jetzt?“");
  assert.match(help.why, /verrät dich: IR \+1, Sicht \+1/);
});

test("Eigene Schüsse für die Animation kommen aus den Meldungen des letzten Zugs", () => {
  const s = { log: [{ turn: 1, from: { c: 1, r: 9 } }], messages: [msg(1, "x", { art: "eigener_schuss", zug: 1, waffe: "seeziel", hex: { c: 3, r: 7 }, ok: true })] } as unknown as GameState;
  assert.deepEqual(eigeneSchuesse(s), [{ art: "seeziel", from: { c: 1, r: 9 }, to: { c: 3, r: 7 }, ok: true }]);
});
