import { test } from "node:test";
import assert from "node:assert/strict";
import type { EnemyController, GameState, Hex, Mark, Orders, Threat } from "../src/index.ts";
import {
  RULES,
  allHexes,
  buildDebrief,
  lessonsFor,
  applyEquipment,
  defaultOrders,
  dist,
  envOf,
  isWater,
  kpCost,
  neighbors,
  newGame,
  passiveEnemy,
  resolveTurn,
  sideGoalResults,
  signatureParts,
  terrain,
  validateOrders,
  validateWaffe,
  waffenAn,
  waffenVorrat,
  waffenVorschau,
  waffenZiele,
} from "../src/index.ts";

const o = (x: Partial<Orders>): Orders => ({ ...defaultOrders(), ...x });
const sicher = () => structuredClone(RULES) as typeof RULES;

/** Fahrt mit einer eingefügten, selbst georteten Einheit in `d` Hex Abstand. */
function mitZiel(cls: "korvette" | "fregatte", unit: Partial<Threat> & Pick<Threat, "type">, d: number, equip: Parameters<typeof applyEquipment>[1] = [], source: Mark["source"] = "sicht"): { s: GameState; mark: Mark; t: Threat } {
  let s = applyEquipment(newGame({ seed: "W1", difficulty: "normal", shipClass: cls }), equip, RULES);
  s = structuredClone(s);
  const pos = allHexes(s.map).find((h) => isWater(s.map, h) && dist(h, s.ship.pos) === d) as Hex;
  const t: Threat = { id: "ziel-1", side: "kueste", pos, alive: true, ammo: 2, active: true, dir: 1, row: pos.r, ...unit };
  s.threats.push(t);
  const mark: Mark = { id: `sicht-ziel-1-0`, kind: t.type, label: "Ziel", pos, source, turn: s.turn - 1, threatId: t.id, ...(t.variant ? { variant: t.variant } : {}) };
  s.marks.push(mark);
  return { s, mark, t };
}

test("Waffen: wer was hat (Klasse, Ausrüstung) und Vorrat", () => {
  const k = applyEquipment(newGame({ seed: "W0", difficulty: "normal", shipClass: "korvette" }), [], RULES);
  const f = applyEquipment(newGame({ seed: "W0", difficulty: "normal", shipClass: "fregatte" }), ["seeziel"], RULES);
  const u = applyEquipment(newGame({ seed: "W0", difficulty: "normal", shipClass: "uboot" }), ["ubMinen"], RULES);
  assert.deepEqual(waffenAn(k.ship, RULES), ["fla"]);
  assert.deepEqual(waffenAn(f.ship, RULES), ["fla", "seeziel", "ujagd"]);
  assert.deepEqual(waffenAn(u.ship, RULES), ["mine"]);
  assert.equal(waffenVorrat(f.ship, "seeziel", RULES), RULES.waffen.seeziel.vorrat);
  assert.equal(waffenVorrat(f.ship, "ujagd", RULES), RULES.waffen.ujagd.fregatte);
  assert.equal(waffenVorrat(u.ship, "mine", RULES), RULES.waffen.minen.vorrat);
  // alte Spielstände ohne Vorratsfeld: Vorrat aus Klasse und Ausrüstung
  const alt = structuredClone(f.ship);
  delete alt.seeziel;
  delete alt.ujagd;
  assert.equal(waffenVorrat(alt, "seeziel", RULES), 2);
  assert.equal(waffenVorrat(alt, "ujagd", RULES), 2);
});

test("Luftabwehr: nur auf eigene Ortung, nur mit freier Abstrahlung; verrät den Ort", () => {
  const { s, mark } = mitZiel("korvette", { type: "aufklaerer" }, 2);
  assert.deepEqual(waffenZiele(s, "fla", RULES).map((m) => m.id), [mark.id]);
  const w = { art: "fla" as const, ziel: mark.id };
  assert.match(validateOrders(s, o({ waffe: w, emission: "begrenzt" })) ?? "", /frei/);
  assert.equal(validateOrders(s, o({ waffe: w, emission: "frei" })), null);
  assert.equal(kpCost(o({ waffe: w }), RULES), RULES.waffen.fla.kp);
  const ir0 = signatureParts(s.ship, o({ emission: "frei" }), envOf(s), RULES).ir.value;
  const ir1 = signatureParts(s.ship, o({ emission: "frei", waffe: w }), envOf(s), RULES).ir.value;
  assert.equal(ir1, Math.min(6, ir0 + (RULES.waffen.fla.sig.ir ?? 0)));
  const v = waffenVorschau(s, "fla", mark.id, RULES);
  assert.match(v.text, /verrät dich: IR \+1, Sicht \+1 · Kette Küste \+2/);
  assert.ok(v.chance !== null && Math.abs(v.chance - (1 - 0.45 ** 2)) < 1e-9);
  const n = resolveTurn(s, o({ waffe: w, emission: "frei" }), RULES, passiveEnemy);
  assert.equal(n.ship.flaFk, s.ship.flaFk - RULES.waffen.fla.missiles);
  const rec = n.log[0]?.waffen?.[0];
  assert.ok(rec && rec.art === "fla" && rec.kette.nachher > rec.kette.vorher);
  assert.ok(n.messages.some((m) => m.event?.art === "eigener_schuss" && m.event.waffe === "fla"));
  assert.ok(n.messages.some((m) => m.event?.art === "verrat"));
  assert.equal(n.log[0]?.attacks.find((a) => a.by === "spieler")?.kind, "fla");
});

test("Luftabwehr: Treffer nimmt den Aufklärer aus dem Spiel, Ersatz nach 3 Zügen; Meldung gebrochen", () => {
  const R = sicher();
  R.waffen.fla.hit = 1;
  const { s, mark, t } = mitZiel("korvette", { type: "aufklaerer" }, 2);
  const side = s.sides.find((x) => x.id === "kueste") as GameState["sides"][number];
  side.chain = 4;
  side.report = { pos: s.ship.pos, turn: 0 };
  side.assigned = s.threats.find((x) => x.type === "batterie")?.id ?? null;
  s.log.push({ ...(structuredClone(resolveTurn(s, o({}), R, passiveEnemy).log[0]) as GameState["log"][number]), turn: 0, contacts: [{ turn: 0, threatId: t.id, type: "aufklaerer", side: "kueste", sig: "radar", value: 3, dist: 2, need: 6, prob: 0.7, roll: 9, hit: true, aspect: null, causes: [] }] });
  const n = resolveTurn(s, o({ waffe: { art: "fla", ziel: mark.id }, emission: "frei" }), R, passiveEnemy);
  assert.equal(n.threats.find((x) => x.id === t.id)?.alive, false);
  const rec = n.log[n.log.length - 1]?.waffen?.[0];
  assert.equal(rec?.bruch, "melden");
  assert.ok((rec?.kette.nachher ?? 9) <= 2);
  assert.equal(n.ersatz?.length, 1);
  assert.equal(n.verluste?.[0]?.durch, "fla");
  let g = n;
  for (let i = 0; i < 3 && g.status === "laufend"; i++) g = resolveTurn(g, o({}), R, passiveEnemy);
  if (g.status === "laufend") assert.ok(g.threats.some((x) => x.id.startsWith("ersatz-") && x.alive && x.type === "aufklaerer"));
});

test("Seezielflugkörper: braucht Ausrüstung, laut, bricht Zuweisen beim zugewiesenen Schützen", () => {
  const ohne = mitZiel("korvette", { type: "schnellboot" }, 3);
  assert.match(validateOrders(ohne.s, o({ waffe: { art: "seeziel", ziel: ohne.mark.id } })) ?? "", /Ausrüstung/);
  const R = sicher();
  R.waffen.seeziel.abwehr.schnellboot = 0;
  const { s, mark, t } = mitZiel("korvette", { type: "schnellboot" }, 3, ["seeziel"]);
  const w = { art: "seeziel" as const, ziel: mark.id };
  assert.equal(validateOrders(s, o({ waffe: w }), R), null);
  assert.match(validateWaffe(s, o({ waffe: w, gunTarget: "x" }), R) ?? "", /eine Waffe/);
  const p = signatureParts(s.ship, o({ waffe: w, emission: "still" }), envOf(s), R);
  assert.equal(p.abstrahlung.value, RULES.emission.still.abstrahlung + 2);
  const side = s.sides.find((x) => x.id === "kueste") as GameState["sides"][number];
  side.chain = 4;
  side.assigned = t.id;
  side.report = { pos: s.ship.pos, turn: 0 };
  const n = resolveTurn(s, o({ waffe: w }), R, passiveEnemy);
  assert.equal(n.threats.find((x) => x.id === t.id)?.alive, false);
  assert.equal(n.ship.seeziel, RULES.waffen.seeziel.vorrat - 1);
  assert.equal(n.log[0]?.waffen?.[0]?.bruch, "zuweisen");
});

test("U-Jagd: Fregatte mit Leichttorpedo gegen geortetes U-Boot; Treffer löscht dessen Kette", () => {
  const R = sicher();
  R.waffen.ujagd.hit = 1;
  const k = mitZiel("korvette", { type: "uboot", side: "uboot-9" }, 2, [], "sonar");
  assert.match(validateOrders(k.s, o({ waffe: { art: "ujagd", ziel: k.mark.id } })) ?? "", /Korvette/);
  const { s, mark, t } = mitZiel("fregatte", { type: "uboot", side: "uboot-9" }, 2, [], "sonar");
  s.sides.push({ id: "uboot-9", chain: 3, maxChain: 3, report: null, track: s.ship.pos, assigned: null });
  const n = resolveTurn(s, o({ waffe: { art: "ujagd", ziel: mark.id } }), R, passiveEnemy);
  assert.equal(n.threats.find((x) => x.id === t.id)?.alive, false);
  assert.equal(n.ship.ujagd, RULES.waffen.ujagd.fregatte - 1);
  assert.equal(n.log[0]?.waffen?.[0]?.bruch, "uboot");
  assert.ok((n.log[0]?.waffen?.[0]?.kette.nachher ?? 9) <= 2);
});

test("Minen: U-Boot legt in Flach-/Engwasser; Mine zündet unter einem Schiff und verrät das Minenfeld", () => {
  const R = sicher();
  R.waffen.minen.hit = 1;
  let s = applyEquipment(newGame({ seed: "W2", difficulty: "normal", shipClass: "uboot", theater: "sund", mission: "durchbruch" }), ["ubMinen"], RULES);
  s = structuredClone(s);
  const flach = allHexes(s.map).find((h) => terrain(s.map, h) === "flach" && neighbors(h).some((n) => isWater(s.map, n) && terrain(s.map, n) !== "land")) as Hex;
  assert.match(validateOrders(s, o({ emission: "still", waffe: { art: "mine" } })) ?? "", terrain(s.map, s.ship.pos) === "tief" ? /Flachwasser/ : /./);
  s.ship.pos = flach;
  assert.equal(validateOrders(s, o({ emission: "still", waffe: { art: "mine" } })), null);
  const nb = neighbors(flach).find((n) => isWater(s.map, n)) as Hex;
  s.threats.push({ id: "sb-x", type: "schnellboot", side: "kueste", pos: nb, alive: true, ammo: 2, active: true, dir: 1, row: nb.r });
  const auf: EnemyController = (v) => ({ moves: { "sb-x": flach }, activeSonar: [], holdFire: [], sensorsOff: [] });
  const away = neighbors(flach).find((n) => isWater(s.map, n) && !(n.c === nb.c && n.r === nb.r)) as Hex;
  const n = resolveTurn(s, o({ emission: "still", waffe: { art: "mine" }, path: [away], speed: "schleich" }), R, auf);
  assert.equal(n.ship.minen, RULES.waffen.minen.vorrat - 1);
  assert.equal(n.eigeneMinen?.[0]?.scharf, false);
  assert.equal(n.threats.find((x) => x.id === "sb-x")?.alive, false);
  const det = n.log[0]?.waffen?.find((w) => w.detonation);
  assert.ok(det && det.at.c === flach.c && det.at.r === flach.r);
  assert.ok(n.messages.some((m) => m.event?.art === "mine_gelegt") && n.messages.some((m) => m.event?.art === "mine_detoniert"));
  assert.match(validateOrders({ ...n, ship: { ...n.ship, pos: flach } }, o({ emission: "still", waffe: { art: "mine" } })) ?? "ok", /ok|schon/);
});

test("Nebenziel „Engpass sperren“: kommt mit Minen an Bord, erfüllt durch eine Mine an der Marke", () => {
  let found = false;
  for (let i = 0; i < 30 && !found; i++) {
    const g = newGame({ seed: `NZ${i}`, difficulty: "normal", shipClass: "uboot", theater: "fjord", ereignisse: true });
    if (g.ereignisse?.some((e) => e.art === "nebenziel")) continue;
    const s = applyEquipment(g, ["ubMinen"], RULES);
    const e = s.ereignisse?.find((x) => x.nebenziel === "sperren");
    if (!e?.ziel) continue;
    found = true;
    assert.ok(["eng", "flach"].includes(terrain(s.map, e.ziel)));
    assert.ok(s.messages.some((m) => m.event?.ereignisId === e.id));
    const ohne = applyEquipment(s, [], RULES);
    assert.ok(!ohne.ereignisse?.some((x) => x.nebenziel === "sperren"));
    const done = structuredClone(s);
    done.log.push({ ...(resolveTurn(s, o({ emission: "still" }), RULES, passiveEnemy).log[0] as GameState["log"][number]), waffen: [{ art: "mine", zug: 1, at: e.ziel, treffer: false, chance: 1, sig: [], kette: { side: "kueste", vorher: 0, nachher: 0 } }] });
    assert.equal(sideGoalResults(done, RULES).find((x) => x.id === e.id)?.ok, true);
  }
  assert.ok(found);
});

test("Ohne Waffen bleibt der Zug wie bisher (kein waffen-Feld, gleiche Würfel)", () => {
  const s = applyEquipment(newGame({ seed: "W3", difficulty: "normal", shipClass: "fregatte" }), [], RULES);
  const a = resolveTurn(s, o({}), RULES);
  assert.equal(a.log[0]?.waffen, undefined);
  assert.equal(a.eigeneMinen, undefined);
  assert.equal(a.verluste, undefined);
});

test("Nachbesprechung und Lehren: Einsatz mit Folgen, teurer Schuss als Lehre", () => {
  const { s, mark } = mitZiel("korvette", { type: "schnellboot" }, 3, ["seeziel"]);
  const side = s.sides.find((x) => x.id === "kueste") as GameState["sides"][number];
  side.chain = 2;
  const n = resolveTurn(s, o({ waffe: { art: "seeziel", ziel: mark.id } }), RULES, passiveEnemy);
  const d = buildDebrief(n, RULES);
  assert.equal(d.waffen?.length, 1);
  assert.match(d.waffen?.[0]?.folge ?? "", /Küste Verfolgen → (Melden|Zuweisen|Wirkung)/);
  const l = lessonsFor(n, RULES).lehren.find((x) => x.art === "waffe");
  assert.match(l?.text ?? "", /Dein Seezielflugkörper in Zug 1 brachte die Küste auf/);
  assert.equal(buildDebrief(resolveTurn(s, o({}), RULES, passiveEnemy), RULES).waffen, undefined);
});
