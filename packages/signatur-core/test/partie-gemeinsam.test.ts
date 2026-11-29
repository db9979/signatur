// 0.8.0: Gemeinsam gegen die KI (VORLAGE-MEHRSPIELER 5) – zwei gekoppelte Fahrten, eine Küste, Datenlink,
// Fla-Schirm, KI für säumige Partner, gemeinsame Wertung, kein Wissensleck zwischen Partnern, Nachspielen.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, GemeinsamRolle, GemeinsamStand, Orders } from "../src/index.ts";
import {
  PARTIE,
  RULES,
  abbrechenGemeinsam,
  aktiveRollen,
  aufgebenGemeinsam,
  checkGemeinsamBefehl,
  dist,
  filtereNachricht,
  gemeinsamSicht,
  gemeinsamWertung,
  gleicherVerlaufGemeinsam,
  nachrechnenGemeinsam,
  neueGemeinsam,
  partnerKI,
  vorlageText,
  waehleGemeinsamSchiff,
  zugGemeinsam,
} from "../src/index.ts";

function start(seed: string, mission: "geleit" | "durchbruch2" = "durchbruch2", partner: "korvette" | "fregatte" | "uboot" = "korvette", stufe: "leicht" | "normal" | "schwer" = "normal"): GemeinsamStand {
  let g = neueGemeinsam({ seed, stufe, schauplatz: "sund", mission });
  g = waehleGemeinsamSchiff(g, "geleitschutz", "fregatte", []);
  return waehleGemeinsamSchiff(g, "partner", mission === "geleit" ? "uboot" : partner, []);
}

const ki = (g: GemeinsamStand, r: GemeinsamRolle, patch: Partial<Orders> = {}) => (g.fahrten[r].status === "laufend" ? { orders: { ...partnerKI(g.fahrten[r], RULES), ...patch } } : null);

test("Gemeinsam: zwei Fahrten auf derselben Karte mit denselben Einheiten, Schiffe je Rolle", () => {
  const g0 = neueGemeinsam({ seed: "gm-1", stufe: "normal", schauplatz: "fjord", mission: "geleit" });
  assert.equal(g0.phase, "ausruestung");
  assert.deepEqual(g0.fahrten.geleitschutz.map, g0.fahrten.partner.map);
  assert.deepEqual(g0.fahrten.geleitschutz.threats, g0.fahrten.partner.threats);
  assert.ok(g0.fahrten.geleitschutz.escort, "Geleit: Versorger beim Geleitschutz");
  assert.equal(g0.fahrten.partner.escort, null);
  assert.equal(dist(g0.fahrten.partner.ship.pos, g0.fahrten.geleitschutz.ship.pos), 1);
  assert.throws(() => waehleGemeinsamSchiff(g0, "geleitschutz", "uboot", []), /nicht vorgesehen/);
  assert.throws(() => waehleGemeinsamSchiff(g0, "partner", "korvette", []), /nicht vorgesehen/, "Geleit: Partner ist das U-Boot als Vorpostenjäger");
  const g1 = waehleGemeinsamSchiff(g0, "partner", "uboot", ["ubAnechoic"]);
  assert.equal(g1.phase, "ausruestung");
  assert.throws(() => waehleGemeinsamSchiff(g1, "partner", "uboot", []), /schon gewählt/);
  const g2 = waehleGemeinsamSchiff(g1, "geleitschutz", "korvette", ["flaPlus"]);
  assert.equal(g2.phase, "laufend");
  assert.deepEqual(aktiveRollen(g2), ["geleitschutz", "partner"]);
  assert.throws(() => neueGemeinsam({ seed: "x", stufe: "normal", schauplatz: "sund", mission: "jagd" as never }));
});

test("Gemeinsam: ein Zug – eine Küste, je Schiff eigene Kette, Einheiten danach gleich", () => {
  let g = start("gm-2", "durchbruch2", "korvette", "schwer");
  for (let i = 0; i < 6 && g.phase === "laufend"; i++) {
    g = zugGemeinsam(g, { geleitschutz: ki(g, "geleitschutz", { emission: "frei" }), partner: ki(g, "partner") });
    assert.deepEqual(g.fahrten.geleitschutz.threats, g.fahrten.partner.threats, "Einheiten beider Fahrten stimmen überein");
  }
  assert.ok(g.fahrten.geleitschutz.log.length >= 1 && g.fahrten.partner.log.length >= 1);
  const enemyMoves = g.fahrten.partner.log[0]?.threatPos;
  assert.ok(enemyMoves, "Gegner hat sich im ersten Teil bewegt");
});

test("Gemeinsam: Datenlink – Abstrahlung +1 für jeden Sender, Lagebild nur wenn beide senden", () => {
  let g = start("gm-3", "durchbruch2", "fregatte");
  g = zugGemeinsam(g, { geleitschutz: ki(g, "geleitschutz", { datenlink: true }), partner: ki(g, "partner") });
  const recG = g.fahrten.geleitschutz.log[0]!;
  const recP = g.fahrten.partner.log[0]!;
  assert.equal(recG.sigs.abstrahlung, RULES.emission.still.abstrahlung + PARTIE.gemeinsam.datenlink, "Sender strahlt ab");
  assert.equal(recP.sigs.abstrahlung, RULES.emission.still.abstrahlung);
  assert.equal(g.zuege[0]?.link, false, "nur einer sendet: kein gemeinsames Lagebild");
  g = zugGemeinsam(g, { geleitschutz: ki(g, "geleitschutz", { datenlink: true }), partner: ki(g, "partner", { datenlink: true }) });
  assert.equal(g.zuege[1]?.link, true);
  const v = gemeinsamSicht(g, "partner", "partie-9");
  assert.equal(v.link, true);
  assert.ok(v.lage.marks.filter((m) => m.id.startsWith("dl-")).every((m) => !m.threatId), "Datenlink-Marken taugen nicht als Waffenziel");
});

test("Gemeinsam: kein Wissensleck – ohne Datenlink nichts vom Lagebild des Partners, nie die wahre Lage", () => {
  for (const seed of ["gm-l1", "gm-l2", "gm-l3"]) {
    let g = start(seed, "durchbruch2", "korvette", "schwer");
    for (let i = 0; i < 10 && g.phase === "laufend"; i++) {
      const link = i % 3 === 2;
      g = zugGemeinsam(g, { geleitschutz: ki(g, "geleitschutz", { emission: "frei", datenlink: link }), partner: ki(g, "partner", { datenlink: link }) });
      for (const r of ["geleitschutz", "partner"] as const) {
        const v = gemeinsamSicht(g, r, "partie-1");
        const other = g.fahrten[r === "partner" ? "geleitschutz" : "partner"];
        const own = g.fahrten[r];
        assert.equal(v.lage.threats.length, 0, "keine Einheiten");
        assert.equal(v.lage.sides.length, 0, "keine Ketten der Küste");
        assert.ok(v.lage.log.every((t) => t.contacts.length === 0), "keine Würfe");
        assert.equal(v.lage.seed, "partie-1");
        assert.deepEqual(v.partner.pos, other.ship.pos, "Partnerort ist bekannt");
        const fremd = other.marks.filter((m) => m.source !== "lagebrief" && !own.marks.some((x) => x.id === m.id));
        if (!g.zuege.at(-1)?.link) {
          assert.ok(!v.lage.marks.some((m) => m.id.startsWith("dl-")), `${seed}: ohne Datenlink keine Partner-Marken`);
          assert.ok(!v.lage.messages.some((m) => m.text.startsWith("Datenlink")), "ohne Datenlink keine Partner-Meldungen");
          for (const m of fremd) assert.ok(!v.lage.marks.some((x) => x.id === m.id), "fremde Marke nicht übernommen");
          assert.equal(v.lage.bearings.length, own.bearings.length, "nur eigene Peilungen");
        }
      }
    }
  }
});

test("Gemeinsam: U-Boot auf Tiefe hat keinen Datenlink; Fla-Schirm nur Geleitschutz", () => {
  const g = start("gm-4", "geleit");
  const p = g.fahrten.partner;
  const tief: Orders = { ...partnerKI(p, RULES), depth: "tief", path: [], datenlink: true };
  const err = checkGemeinsamBefehl(g, "partner", { orders: tief });
  assert.ok(err, "Datenlink auf Tiefe abgelehnt (oder Tiefe hier nicht erlaubt)");
  assert.match(checkGemeinsamBefehl(g, "partner", { orders: partnerKI(p, RULES), schirm: true }) ?? "", /nur der Geleitschutz/);
});

test("Gemeinsam: Fla-Schirm leiht dem Partner die Fla-FK des Geleitschutzes (in Reichweite)", () => {
  let found = false;
  for (let n = 0; n < 40 && !found; n++) {
    let g = start(`gm-fla-${n}`, "durchbruch2", "korvette", "schwer");
    for (let i = 0; i < 12 && g.phase === "laufend" && !found; i++) {
      const before = { g: g.fahrten.geleitschutz.ship.flaFk, p: g.fahrten.partner.ship.flaFk };
      const og = { ...partnerKI(g.fahrten.geleitschutz, RULES), emission: "frei" as const, path: [] };
      const op = { ...partnerKI(g.fahrten.partner, RULES), emission: "frei" as const, path: [] };
      const both = aktiveRollen(g).length === 2;
      g = zugGemeinsam(g, { geleitschutz: g.fahrten.geleitschutz.status === "laufend" ? { orders: og, schirm: true } : null, partner: g.fahrten.partner.status === "laufend" ? { orders: op } : null });
      const z = g.zuege.at(-1)!;
      assert.ok(g.fahrten.partner.ship.flaFk <= before.p, "Partner bekommt keine Fla-FK geschenkt");
      const partnerAtt = g.fahrten.partner.log.at(-1)?.attacks.some((a) => a.kind === "flugkoerper" && a.by !== "spieler" && !a.detail?.fehlziel);
      const ownAtt = g.fahrten.geleitschutz.log.at(-1)?.turn === z.zug && g.fahrten.geleitschutz.log.at(-1)?.attacks.some((a) => a.kind === "flugkoerper" && a.by !== "spieler");
      if (both && z.schirmWirksam && partnerAtt && !ownAtt && g.fahrten.geleitschutz.ship.flaFk < before.g) found = true;
    }
  }
  assert.ok(found, "in einer der Lagen setzte der Geleitschutz Fla-FK für den Partner ein");
});

test("Gemeinsam: säumiger Partner – KI fährt; Nachspielen deterministisch; Wertung gemeinsam", () => {
  let g = start("gm-5", "geleit");
  for (let i = 0; i < 40 && g.phase === "laufend"; i++) g = zugGemeinsam(g, { geleitschutz: i % 4 === 1 ? null : ki(g, "geleitschutz"), partner: i % 3 === 0 ? null : ki(g, "partner", { datenlink: i % 2 === 0 && g.fahrten.partner.ship.depth !== "tief" }) });
  assert.equal(g.phase, "beendet");
  assert.ok(g.zuege.some((z) => z.auto.length > 0));
  assert.ok(gleicherVerlaufGemeinsam(g, nachrechnenGemeinsam(g)), "Nachspielen ergibt denselben Verlauf");
  const w = gemeinsamWertung(g);
  assert.equal(w.gewertet, true);
  assert.equal(w.summe, Math.round((w.fahrten.geleitschutz.summe + w.fahrten.partner.summe) * w.faktor));
  if (g.ende?.erfuellt !== "ganz") assert.equal(w.faktor, PARTIE.gemeinsam.halbe);
  assert.equal(g.ende?.sieg, g.ende?.erfuellt === "ganz", "Geleit: Sieg nur, wenn beide ankommen");
});

test("Gemeinsam: Aufgabe und Abbruch", () => {
  const g = start("gm-6");
  const a = aufgebenGemeinsam(g, "partner");
  assert.equal(a.ende?.grund, "aufgabe");
  assert.equal(a.ende?.sieg, false);
  assert.equal(gemeinsamWertung(a).fahrten.partner.zeilen[0]?.label, "Aufgegeben");
  const b = abbrechenGemeinsam(g, "regeln");
  assert.equal(gemeinsamWertung(b).gewertet, false);
  assert.throws(() => zugGemeinsam(a, {}));
});

test("Nachrichten: Vorlagen mit Peilung, Freitext gekürzt und gefiltert", () => {
  assert.equal(vorlageText("stoere", 30), "Störe Radar 030");
  assert.equal(vorlageText("still"), "Gehe still");
  const lang = filtereNachricht("x".repeat(300));
  assert.equal([...lang.text].length, PARTIE.gemeinsam.nachricht);
  assert.ok(lang.geaendert);
  assert.equal(filtereNachricht("  Hallo\n\tPartner  ").text, "Hallo Partner");
  assert.equal(filtereNachricht("Komm auf www.example.com oder https://böse.de/x").text, "Komm auf [Link entfernt] oder [Link entfernt]");
  assert.equal(filtereNachricht("schreib an a.b@example.org").text, "schreib an [Adresse entfernt]");
  assert.match(filtereNachricht("du Arschloch").text, /^du \*+$/);
  assert.equal(filtereNachricht("<script>alert(1)</script>").text, "<script>alert(1)</script>", "Text bleibt Text – die Anzeige maskiert");
  assert.equal(filtereNachricht("a​b‮c").text, "a b c");
  assert.equal(filtereNachricht("   ").text, "");
});

void (null as unknown as GameState);
