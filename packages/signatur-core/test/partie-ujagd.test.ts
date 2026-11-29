// 0.8.0: U-Boot gegen U-Jäger (VORLAGE-MEHRSPIELER 4) – eigener Katalog, U-Boot als Gejagter, aktives Sonar,
// Tauchpunkt, Bojenfeld, automatischer Zug des U-Boots, kein Wissensleck, Nachspielen.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Hex, JaegerBefehle, Orders, PartieStand } from "../src/index.ts";
import {
  PARTIE,
  RULES,
  allHexes,
  autoAufstellung,
  befehlsPunkte,
  bojenRest,
  checkAufstellung,
  checkJaegerBefehle,
  defaultOrders,
  dist,
  gejagtSicht,
  gleicherVerlauf,
  haltungHalten,
  isWater,
  jaegerSicht,
  leereBefehle,
  nachrechnen,
  neuePartie,
  partieWertung,
  planPath,
  platzFelder,
  reachable,
  stelleAuf,
  validateOrders,
  waehleSchiff,
  zugAuswerten,
} from "../src/index.ts";

function ujagd(seed: string, schauplatz: "sund" | "fjord" | "kueste" | "offen" = "kueste"): PartieStand {
  let p = neuePartie({ seed, stufe: "schwer", schauplatz, art: "ujagd" });
  const m = p.spiel.map;
  const f = (art: Parameters<typeof platzFelder>[1], i: number) => platzFelder(m, art)[i] as Hex;
  const fr = platzFelder(m, "ujagdfregatte").sort((a, b) => dist(a, m.start) - dist(b, m.start))[2] as Hex;
  p = stelleAuf(p, [
    { art: "ujagdfregatte", pos: fr },
    { art: "ujagdheli", pos: f("ujagdheli", 3) },
    { art: "aufklaerer", pos: f("aufklaerer", 1) },
    { art: "kuestenradar", pos: f("kuestenradar", 2) },
  ]);
  return waehleSchiff(p, "uboot", []);
}

function nord(g: GameState, depth: Orders["depth"] = "sehrohr"): Orders {
  const t = reachable(g, "schleich", RULES, depth).sort((x, y) => x.r - y.r)[0];
  return { ...defaultOrders(), speed: "schleich", emission: "still", depth, path: t ? (planPath(g, t, "schleich", RULES, depth) ?? []) : [] };
}

const einheit = (p: PartieStand, art: string) => p.spiel.threats.find((t) => (t.variant ?? t.type) === art);

test("U-Jagd: U-Boot gegen eigenen Katalog, Missionen je Schauplatz", () => {
  const p = neuePartie({ seed: "uj-1", stufe: "normal", schauplatz: "fjord", art: "ujagd" });
  assert.equal(p.art, "ujagd");
  assert.equal(p.spiel.ship.cls, "uboot");
  assert.equal(p.optionen.mission, "durchbruch");
  assert.equal(neuePartie({ seed: "uj-1", stufe: "normal", schauplatz: "kueste", art: "ujagd", mission: "lauschposten" }).spiel.mission, "lauschposten");
  assert.equal(neuePartie({ seed: "uj-o", stufe: "normal", schauplatz: "offen", art: "ujagd" }).spiel.mission, "sperrlinie");
  assert.throws(() => neuePartie({ seed: "uj-1", stufe: "normal", schauplatz: "offen", art: "jagd" }));
  assert.throws(() => neuePartie({ seed: "uj-1", stufe: "normal", schauplatz: "fjord", art: "ujagd", mission: "geleit" }));
  const m = p.spiel.map;
  const fr = platzFelder(m, "ujagdfregatte")[0] as Hex;
  assert.equal(checkAufstellung(m, "normal", [{ art: "ujagdfregatte", pos: fr }], "ujagd").length, 0);
  assert.ok(checkAufstellung(m, "normal", [{ art: "ujagdfregatte", pos: fr }], "jagd").some((e) => /gibt es in dieser Partie nicht/.test(e.text)));
  assert.ok(checkAufstellung(m, "normal", [{ art: "batterie", pos: platzFelder(m, "batterie")[0] as Hex }], "ujagd").length > 0, "Batterie gehört nicht zum U-Jagd-Katalog");
  const zuviel = [0, 1, 2].map((i) => ({ art: "ujagdfregatte" as const, pos: platzFelder(m, "ujagdfregatte")[i * 5] as Hex }));
  assert.ok(checkAufstellung(m, "schwer", zuviel, "ujagd").some((e) => /höchstens 2/.test(e.text)));
  assert.throws(() => waehleSchiff(stelleAuf(p, [{ art: "ujagdfregatte", pos: fr }]), "korvette", []), /nicht vorgesehen/);
  const auto = autoAufstellung(m, "normal", "uj-1", "ujagd");
  assert.equal(checkAufstellung(m, "normal", auto, "ujagd").length, 0);
  assert.ok(auto.some((e) => e.art === "ujagdfregatte"));
});

test("U-Jagd: Einheiten mit Waffen gegen das U-Boot, Hubschrauber ab Zug 2", () => {
  const p = ujagd("uj-2");
  assert.equal(einheit(p, "aufklaerer")?.ammo, 2, "Seefernaufklärer trägt Leichttorpedos");
  assert.equal(einheit(p, "ujagdfregatte")?.ammo, RULES.units.ujagdfregatte.ammo);
  const heli = einheit(p, "ujagdheli")!;
  assert.equal(heli.active, false);
  const ziel = allHexes(p.spiel.map).find((h) => dist(h, heli.pos) === 3) as Hex;
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), bewegen: { [heli.id]: ziel } }) ?? "", /ab Zug 2/);
  const p2 = zugAuswerten(p, nord(p.spiel), leereBefehle());
  const h2 = einheit(p2, "ujagdheli")!;
  const sprung = allHexes(p2.spiel.map).find((h) => dist(h, h2.pos) === 4) as Hex;
  assert.equal(checkJaegerBefehle(p2, { ...leereBefehle(), bewegen: { [h2.id]: sprung } }), null, "Tauchpunkt bis 4 Hex");
  const weit = allHexes(p2.spiel.map).find((h) => dist(h, h2.pos) === 6) as Hex;
  assert.ok(checkJaegerBefehle(p2, { ...leereBefehle(), bewegen: { [h2.id]: weit } }));
  const p3 = zugAuswerten(p2, nord(p2.spiel), { ...leereBefehle(), bewegen: { [h2.id]: sprung } });
  assert.deepEqual(einheit(p3, "ujagdheli")?.pos, sprung);
});

test("U-Jagd: aktives Sonar verrät die Fregatte mit Peilung und Entfernung, nur gegen das U-Boot", () => {
  let p = ujagd("uj-3");
  const fr = einheit(p, "ujagdfregatte")!;
  assert.equal(checkJaegerBefehle(p, { ...leereBefehle(), aktiv: [fr.id] }), null);
  assert.equal(befehlsPunkte({ ...leereBefehle(), aktiv: [fr.id] }), 0);
  assert.ok(checkJaegerBefehle(p, { ...leereBefehle(), aktiv: [einheit(p, "kuestenradar")!.id] }));
  p = zugAuswerten(p, nord(p.spiel), { ...leereBefehle(), aktiv: [fr.id] });
  const d = dist(p.spiel.ship.pos, einheit(p, "ujagdfregatte")!.pos);
  const msg = p.spiel.messages.find((m) => m.event?.art === "aktivsonar");
  if (d <= RULES.activeSonar.heardAt) {
    assert.ok(msg, "U-Boot hört das Aktivsonar");
    assert.equal(msg?.event?.entfernung, d);
    assert.equal(typeof msg?.event?.peilung, "number");
    assert.ok(gejagtSicht(p, "x").messages.some((m) => m.event?.art === "aktivsonar"), "Meldung auch in der bereinigten Sicht");
  }
  assert.equal(jaegerSicht(p).einheiten.find((e) => e.art === "ujagdfregatte")?.aktiv, true);
  const jagd = neuePartie({ seed: "uj-3", stufe: "normal", schauplatz: "sund" });
  const j2 = waehleSchiff(stelleAuf(jagd, [{ art: "schnellboot", pos: platzFelder(jagd.spiel.map, "schnellboot")[0] as Hex }]), "korvette", []);
  assert.match(checkJaegerBefehle(j2, { ...leereBefehle(), aktiv: [j2.spiel.threats[0]!.id] }) ?? "", /nur gegen das U-Boot/);
});

test("U-Jagd: Bojenfeld – 1 BP, ins Wasser nahe dem Aufklärer, Vorrat, hört drei Züge", () => {
  let p = ujagd("uj-4");
  const air = einheit(p, "aufklaerer")!;
  const wasser = (q: PartieStand) => {
    const a = einheit(q, "aufklaerer")!;
    return allHexes(q.spiel.map).filter((h) => isWater(q.spiel.map, h) && dist(h, a.pos) <= PARTIE.ujagd.bojenWeite)[0] as Hex;
  };
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), bojen: { [air.id]: { c: 0, r: 0 } } }) ?? "", /noch nicht in der Luft/);
  for (let i = 0; i < 3; i++) p = zugAuswerten(p, nord(p.spiel), leereBefehle());
  assert.ok(einheit(p, "aufklaerer")!.active);
  const h = wasser(p);
  const b: JaegerBefehle = { ...leereBefehle(), bojen: { [air.id]: h } };
  assert.equal(befehlsPunkte(b), 1);
  assert.equal(checkJaegerBefehle(p, b), null);
  assert.match(checkJaegerBefehle(p, { ...b, kurs: { [air.id]: h } }) ?? "", /nicht beides/);
  const land = allHexes(p.spiel.map).find((x) => !isWater(p.spiel.map, x) && dist(x, einheit(p, "aufklaerer")!.pos) <= 2);
  if (land) assert.match(checkJaegerBefehle(p, { ...leereBefehle(), bojen: { [air.id]: land } }) ?? "", /Wasser/);
  const zug = p.spiel.turn;
  p = zugAuswerten(p, nord(p.spiel), b);
  const feld = p.spiel.threats.find((t) => t.id === `bojen-${air.id}-${zug}`);
  assert.ok(feld?.active, "Bojenfeld liegt");
  assert.deepEqual(einheit(p, "aufklaerer")?.pos, h, "Aufklärer flog zum Abwurf");
  assert.equal(bojenRest(p.spiel, air.id), PARTIE.ujagd.bojenVorrat - 1);
  assert.ok(jaegerSicht(p).einheiten.some((e) => e.name === "Bojenfeld" && e.bisZug === zug + PARTIE.ujagd.bojenZuege - 1));
  for (let i = 0; i < PARTIE.ujagd.bojenZuege && p.phase === "laufend"; i++) p = zugAuswerten(p, nord(p.spiel), leereBefehle());
  if (p.phase === "laufend") {
    p = zugAuswerten(p, nord(p.spiel), leereBefehle());
    assert.equal(p.spiel.threats.find((t) => t.id === `bojen-${air.id}-${zug}`)?.active, false, "Bojenfeld verstummt");
  }
});

test("U-Jagd: Frist abgelaufen – U-Boot hält Tiefe, schnorchelt oder taucht bei leerer Batterie auf", () => {
  const p = ujagd("uj-5");
  const s = structuredClone(p.spiel);
  s.ship.battery = 0;
  s.ship.depth = "tief";
  const o = haltungHalten(s);
  assert.equal(validateOrders(s, o, RULES), null);
  assert.ok(o.depth !== "tief");
  const q = zugAuswerten(p, null, null);
  assert.equal(q.zuege[0]?.autoGejagt, true);
  assert.equal(q.zuege[0]?.autoJaeger, true);
});

test("U-Jagd: kein Wissensleck, Nachspielen deterministisch, Wertung", () => {
  let p = ujagd("uj-6", "sund");
  for (let i = 0; i < 30 && p.phase === "laufend"; i++) {
    const js = jaegerSicht(p);
    const b = leereBefehle();
    const fr = js.einheiten.find((e) => e.art === "ujagdfregatte" && e.alive);
    if (fr) b.aktiv = [fr.id];
    const air = js.einheiten.find((e) => e.art === "aufklaerer" && e.active && (e.bojen ?? 0) > 0);
    const w = air ? allHexes(js.map).find((h) => isWater(js.map, h) && dist(h, air.pos) <= 1) : undefined;
    if (air && w && i % 3 === 0) b.bojen = { [air.id]: w };
    for (const s of js.seiten) if (s.feuerErlaubt && befehlsPunkte(b) < PARTIE.bp) b.feuer.push(s.id);
    p = zugAuswerten(p, i % 5 === 4 ? null : nord(p.spiel, i % 2 ? "tief" : "sehrohr"), b);
    const g = gejagtSicht(p, "partie-1");
    assert.equal(g.threats.length, 0, "keine Einheiten der Küste beim U-Boot");
    assert.equal(g.sides.length, 0);
    assert.ok(g.log.every((t) => t.contacts.length === 0 && Object.keys(t.threatPos).length === 0));
    assert.ok(!JSON.stringify(g).includes("bojen-"), "Bojenfelder bleiben geheim");
    const ks = JSON.stringify(jaegerSicht(p));
    assert.ok(!ks.includes('"ship"') && !ks.includes('"battery"') && !ks.includes('"depth"'), "Jäger sieht weder Batterie noch Tiefe");
  }
  const q = nachrechnen(p);
  assert.ok(gleicherVerlauf(p, q), "Nachspielen ergibt denselben Verlauf");
  if (p.ende) {
    const w = partieWertung(p);
    assert.equal(w.gewertet, true);
    assert.ok(w.jaeger.summe >= 0 && w.gejagter.summe >= 0);
  }
});
