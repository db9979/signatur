// 0.7.0: Mehrspieler „Jäger gegen Gejagten“ – Aufstellung, Lagebrief, Befehle, gleichzeitige Auswertung, Wertung.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Aufstellung, GameState, Hex, JaegerBefehle, Orders, PartieStand } from "../src/index.ts";
import {
  PARTIE,
  RULES,
  abbrechen,
  allowedSpeeds,
  envOf,
  aufgeben,
  aufstellungsPunkte,
  autoAufstellung,
  checkAufstellung,
  checkJaegerBefehle,
  defaultOrders,
  dist,
  gleicherVerlauf,
  haltungHalten,
  leereBefehle,
  nachrechnen,
  neighbors,
  neuePartie,
  partieRegelVersion,
  partieWertung,
  planPath,
  platzFelder,
  reachable,
  stelleAuf,
  terrain,
  waehleSchiff,
  zugAuswerten,
} from "../src/index.ts";

const used: Hex[] = [];
const np = (o: Parameters<typeof neuePartie>[0]) => {
  used.length = 0;
  return neuePartie(o);
};
const near = (p: PartieStand, art: Aufstellung[number]["art"], r: number, c?: number): Hex => {
  const m = p.spiel.map;
  const h = platzFelder(m, art).filter((x) => !used.some((u) => u.c === x.c && u.r === x.r)).sort((a, b) => Math.abs(a.r - r) - Math.abs(b.r - r) || Math.abs(a.c - (c ?? m.start.c)) - Math.abs(b.c - (c ?? m.start.c)))[0] as Hex;
  used.push(h);
  return h;
};

/** Partie mit Radaren, Batterie und Peilstation dicht am Weg – die Kette erreicht früh „Zuweisen“. */
function scharf(seed = "feuer-1"): PartieStand {
  let p = np({ seed, stufe: "schwer", schauplatz: "sund" });
  p = stelleAuf(p, [
    { art: "kuestenradar", pos: near(p, "kuestenradar", 8) },
    { art: "kuestenradar", pos: near(p, "kuestenradar", 5) },
    { art: "batterie", pos: near(p, "batterie", 6) },
    { art: "peilstation", pos: near(p, "peilstation", 7) },
  ]);
  return waehleSchiff(p, "fregatte", []);
}

function nordwaerts(g: GameState, emission: Orders["emission"] = "frei"): Orders {
  const speed = allowedSpeeds(g.ship, RULES, envOf(g)).includes("marsch") ? "marsch" : "schleich";
  const t = reachable(g, speed, RULES).sort((x, y) => x.r - y.r)[0];
  return { ...defaultOrders(), speed, emission, path: t ? (planPath(g, t, speed, RULES) ?? []) : [] };
}

function bis4(p: PartieStand): PartieStand {
  for (let i = 0; i < 6 && p.phase === "laufend"; i++) {
    if (p.spiel.sides.some((s) => s.id === "kueste" && s.chain >= 4)) return p;
    p = zugAuswerten(p, nordwaerts(p.spiel), leereBefehle());
  }
  return p;
}

test("Neue Partie: gleicher Seed = gleiche Karte, Mittel stellt der Jäger", () => {
  const a = neuePartie({ seed: "x-1", stufe: "normal", schauplatz: "fjord" });
  const b = neuePartie({ seed: "x-1", stufe: "normal", schauplatz: "fjord" });
  assert.deepEqual(a.spiel.map, b.spiel.map);
  assert.equal(a.spiel.threats.length, 0);
  assert.equal(a.phase, "aufstellung");
  assert.equal(a.regel, partieRegelVersion(RULES.version));
  assert.throws(() => neuePartie({ seed: "x", stufe: "normal", schauplatz: "offen" }));
});

test("Aufstellung: Punkte, höchstens 2 gleiche, Plätze, Abstand zum Start", () => {
  const p = np({ seed: "auf-1", stufe: "leicht", schauplatz: "sund" });
  const m = p.spiel.map;
  const ok: Aufstellung = [
    { art: "kuestenradar", pos: near(p, "kuestenradar", 6) },
    { art: "batterie", pos: near(p, "batterie", 4) },
    { art: "schnellboot", pos: near(p, "schnellboot", 5) },
  ];
  assert.deepEqual(checkAufstellung(m, "leicht", ok), []);
  assert.equal(aufstellungsPunkte(ok), 9);
  const teuer: Aufstellung = [...ok, { art: "uboot", pos: near(p, "uboot", 6) }];
  assert.match(checkAufstellung(m, "leicht", teuer)[0]?.text ?? "", /13 Punkte/);
  assert.equal(checkAufstellung(m, "schwer", teuer).length, 0);
  const drei = platzFelder(m, "peilstation").slice(0, 3).map((pos) => ({ art: "peilstation" as const, pos }));
  assert.ok(checkAufstellung(m, "schwer", drei).some((e) => /höchstens 2/.test(e.text)));
  const wasser = platzFelder(m, "schnellboot")[0] as Hex;
  assert.ok(checkAufstellung(m, "schwer", [{ art: "kuestenradar", pos: wasser }]).some((e) => /nur Land/.test(e.text)));
  const land = platzFelder(m, "batterie")[0] as Hex;
  assert.ok(checkAufstellung(m, "schwer", [{ art: "schnellboot", pos: land }]).some((e) => /nur Wasser/.test(e.text)));
  const dicht = neighbors(m.start).find((h) => terrain(m, h) !== "land") as Hex;
  assert.ok(checkAufstellung(m, "schwer", [{ art: "fischer", pos: dicht }]).some((e) => /3 Hex vom Startfeld/.test(e.text)));
  assert.ok(checkAufstellung(m, "schwer", []).length > 0);
  const doppelt: Aufstellung = [ok[0] as Aufstellung[number], { art: "peilstation", pos: (ok[0] as Aufstellung[number]).pos }];
  assert.ok(checkAufstellung(m, "schwer", doppelt).some((e) => /belegt/.test(e.text)));
});

test("Aufstellung: Minenfeld zusammenhängend im Flachwasser, Horchkette 4 Felder in Linie", () => {
  for (const seed of ["min-1", "min-2", "min-3", "min-4"]) {
    const p = np({ seed, stufe: "schwer", schauplatz: "inselkette" });
    const m = p.spiel.map;
    const flach = platzFelder(m, "minenfeld");
    const a = flach.find((h) => neighbors(h).some((n) => flach.some((f) => f.c === n.c && f.r === n.r)));
    if (!a) continue;
    const b = neighbors(a).find((n) => flach.some((f) => f.c === n.c && f.r === n.r)) as Hex;
    assert.deepEqual(checkAufstellung(m, "schwer", [{ art: "minenfeld", pos: a, felder: [a, b] }]), []);
    const fern = flach.find((h) => dist(h, a) >= 3) as Hex;
    if (fern) assert.ok(checkAufstellung(m, "schwer", [{ art: "minenfeld", pos: a, felder: [a, fern] }]).some((e) => /zusammenhängen/.test(e.text)));
    const tief = platzFelder(m, "uboot")[0] as Hex;
    assert.ok(checkAufstellung(m, "schwer", [{ art: "minenfeld", pos: tief, felder: [tief] }]).some((e) => /Flachwasser/.test(e.text)));
    // Horchkette: gerade Linie im Tiefwasser
    const deep = platzFelder(m, "horchkette");
    const isDeep = (h: Hex) => deep.some((d) => d.c === h.c && d.r === h.r);
    let line: Hex[] | null = null;
    for (const h of deep) {
      for (let dir = 0; dir < 6 && !line; dir++) {
        const l = [h];
        while (l.length < 4) {
          const nx = neighbors(l[l.length - 1] as Hex)[dir] as Hex;
          if (!isDeep(nx)) break;
          l.push(nx);
        }
        if (l.length === 4) line = l;
      }
      if (line) break;
    }
    if (line) {
      assert.deepEqual(checkAufstellung(m, "schwer", [{ art: "horchkette", pos: line[1] as Hex, felder: line }]), []);
      assert.ok(checkAufstellung(m, "schwer", [{ art: "horchkette", pos: line[0] as Hex, felder: line.slice(0, 3) }]).some((e) => /genau 4/.test(e.text)));
      const knick = [line[0], line[1], line[2], neighbors(line[2] as Hex).find((n) => isDeep(n) && !line?.some((x) => x.c === n.c && x.r === n.r) && dist(n, line?.[0] as Hex) < 3)].filter(Boolean) as Hex[];
      if (knick.length === 4) assert.ok(checkAufstellung(m, "schwer", [{ art: "horchkette", pos: knick[0] as Hex, felder: knick }]).some((e) => /gerader Linie/.test(e.text)));
    }
    return;
  }
  assert.fail("keine Karte mit Flachwasser gefunden");
});

test("Aufstellung: Minen dürfen nicht alle Wege sperren", () => {
  // Sund: schmale Stelle künstlich ganz flach machen und dort verminen
  const p = np({ seed: "sperre-1", stufe: "schwer", schauplatz: "sund" });
  const m = structuredClone(p.spiel.map);
  const r = 5;
  const row: Hex[] = [];
  for (let c = 0; c < m.cols; c++) {
    const i = r * m.cols + c;
    if (m.cells[i] !== "land") {
      m.cells[i] = "flach";
      row.push({ c, r });
    }
  }
  const fields = [row.slice(0, 3), row.slice(3, 6), row.slice(6, 9)].filter((f) => f.length);
  if (row.length > 6) return; // zu breit für 2 Minenfelder (höchstens 6 Felder)
  const a: Aufstellung = fields.slice(0, 2).map((f) => ({ art: "minenfeld", pos: f[0] as Hex, felder: f }));
  assert.ok(checkAufstellung(m, "schwer", a).some((e) => /sperren alle Wege/.test(e.text)));
});

test("Lagebrief aus der echten Aufstellung, Fehler je Stufe (Leicht 0, Normal 1, Schwer 2)", () => {
  for (const [stufe, n] of [["leicht", 0], ["normal", 1], ["schwer", 2]] as const) {
    let p = np({ seed: `brief-${stufe}`, stufe, schauplatz: "kueste" });
    p = stelleAuf(p, [
      { art: "kuestenradar", pos: near(p, "kuestenradar", 6) },
      { art: "batterie", pos: near(p, "batterie", 4) },
      { art: "peilstation", pos: near(p, "peilstation", 3) },
    ]);
    assert.equal(p.spiel.briefErrors.length, n, stufe);
    assert.ok(p.spiel.brief.some((t) => /Gegner aus Fleisch und Blut/.test(t)));
    assert.equal(p.phase, "ausruestung");
    // Marken stehen nahe der echten Mittel (unscharf), nicht exakt verraten
    for (const mk of p.spiel.marks.filter((x) => x.source === "lagebrief")) {
      const real = p.spiel.threats.filter((t) => t.type === mk.kind);
      const phantom = p.spiel.briefErrors.some((e) => e.kind === "zuviel" && e.type === mk.kind);
      if (real.length && !phantom) assert.ok(real.some((t) => dist(t.pos, mk.pos) <= 2), `${mk.kind} nahe am echten Ort`);
    }
  }
});

test("Schiffswahl nach dem Lagebrief: Ausrüstung, nur Schiffe dieser Stufe", () => {
  let p = np({ seed: "schiff-1", stufe: "normal", schauplatz: "sund" });
  assert.throws(() => waehleSchiff(p, "korvette", []), /nicht möglich/);
  p = stelleAuf(p, [{ art: "kuestenradar", pos: near(p, "kuestenradar", 6) }]);
  assert.throws(() => waehleSchiff(p, "uboot", []), /nicht vorgesehen/);
  const q = waehleSchiff(p, "fregatte", ["ram", "tkPlus"]);
  assert.equal(q.phase, "laufend");
  assert.equal(q.spiel.ship.cls, "fregatte");
  assert.deepEqual(q.schiff, { cls: "fregatte", ausruestung: ["ram", "tkPlus"] });
  assert.throws(() => waehleSchiff(p, "fregatte", ["ram", "abgas", "entkopplung", "heli"]));
});

test("Jäger-Befehle: 3 Befehlspunkte, nur erlaubte Einheiten und Ziele, Feuer erst ab Kette 4", () => {
  let p = np({ seed: "bef-1", stufe: "schwer", schauplatz: "sund" });
  p = stelleAuf(p, [
    { art: "schnellboot", pos: near(p, "schnellboot", 5) },
    { art: "schnellboot", pos: near(p, "schnellboot", 3) },
    { art: "aufklaerer", pos: near(p, "aufklaerer", 4) },
    { art: "kuestenradar", pos: near(p, "kuestenradar", 6) },
  ]);
  p = waehleSchiff(p, "korvette", []);
  const [sb1, sb2, air, radar] = p.spiel.threats;
  const step = (id: string) => {
    const t = p.spiel.threats.find((x) => x.id === id);
    return neighbors(t?.pos as Hex).find((h) => terrain(p.spiel.map, h) !== "land") as Hex;
  };
  const b: JaegerBefehle = { ...leereBefehle(), bewegen: { [sb1?.id as string]: step(sb1?.id as string), [sb2?.id as string]: step(sb2?.id as string) }, kurs: { [air?.id as string]: { c: 4, r: 4 } } };
  assert.equal(checkJaegerBefehle(p, b), null);
  assert.match(checkJaegerBefehle(p, { ...b, schein: { vorlage: "gemeldet" } }) ?? "", /3 Befehlspunkte/);
  assert.equal(checkJaegerBefehle(p, { ...leereBefehle(), schweigen: [radar?.id as string, sb1?.id as string], schein: { vorlage: "entwarnung" } }), null);
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), schein: { vorlage: "suche" } }) ?? "", /Richtung/);
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), bewegen: { [radar?.id as string]: step(radar?.id as string) } }) ?? "", /nur Schnellboote/);
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), bewegen: { [sb1?.id as string]: { c: 0, r: 12 } } }) ?? "", /kommt nicht/);
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), feuer: ["kueste"] }) ?? "", /Kette 4/);
  assert.match(checkJaegerBefehle(p, { ...leereBefehle(), kurs: { [sb1?.id as string]: { c: 1, r: 1 } } }) ?? "", /Seefernaufklärer/);
  // Ausgeführt: Schnellboote stehen am befohlenen Feld
  const q = zugAuswerten(p, { ...defaultOrders(), path: [] }, b);
  assert.deepEqual(q.spiel.threats.find((t) => t.id === sb1?.id)?.pos, b.bewegen[sb1?.id as string]);
  assert.deepEqual(q.kurse[air?.id as string], { c: 4, r: 4 });
});

test("Feuerbefehl: ohne Befehl hält die Kette auf Zuweisen, mit Befehl fällt die Salve", () => {
  const p = bis4(scharf());
  assert.ok(p.spiel.sides.some((s) => s.id === "kueste" && s.chain >= 4), "Kette erreicht Zuweisen");
  const o = nordwaerts(p.spiel);
  const ohne = zugAuswerten(p, o, leereBefehle());
  assert.equal(ohne.spiel.log.at(-1)?.attacks.filter((a) => a.by !== "spieler").length, 0, "kein Schuss ohne Befehl");
  const mit = zugAuswerten(p, o, { ...leereBefehle(), feuer: ["kueste"] });
  const att = mit.spiel.log.at(-1)?.attacks.filter((a) => a.by !== "spieler") ?? [];
  // Schuss nur, wenn die Spur steht (Kontakt im Zug); dann genau einer
  if (mit.spiel.log.at(-1)?.chains.kueste === 4 || att.length) assert.equal(att.length, 1);
  assert.ok(!mit.spiel.sides.some((s) => "noLaunch" in s), "Haken bleibt nicht im Spielstand");
});

test("Schweigen: Einheit mit abgeschalteten Sensoren findet nichts", () => {
  const p = scharf("schweig-1");
  const all = p.spiel.threats.filter((t) => t.type !== "minenfeld").map((t) => t.id);
  let q = p;
  for (let i = 0; i < 4 && q.phase === "laufend"; i++) q = zugAuswerten(q, nordwaerts(q.spiel), { ...leereBefehle(), schweigen: all });
  assert.equal(q.spiel.log.flatMap((t) => t.contacts).length, 0);
  assert.ok(q.spiel.sides.every((s) => s.chain === 0));
});

test("Scheinmeldung kommt beim Gejagten als abgefangene Meldung an", () => {
  const p = scharf("schein-1");
  const q = zugAuswerten(p, { ...defaultOrders(), path: [], emission: "still", speed: "schleich" }, { ...leereBefehle(), schein: { vorlage: "gemeldet" } });
  const msgs = q.spiel.messages.filter((m) => m.turn === 1);
  const fake = msgs.find((m) => m.text.includes("Funkspruch abgefangen"));
  assert.ok(fake);
  assert.equal(fake?.event?.art, "funkspruch");
  assert.ok(!msgs.some((m) => m.text === "Ruhige Lage. Keine Meldungen."), "keine verräterische „Ruhige Lage“");
  assert.deepEqual(q.schein, [{ zug: 1, text: fake?.text }]);
});

test("Frist abgelaufen: Gejagter hält Haltung ohne Bewegung, Jäger übernimmt die KI", () => {
  let p = scharf("frist-1");
  p = zugAuswerten(p, { ...nordwaerts(p.spiel, "still"), speed: "schleich", path: nordwaerts(p.spiel, "still").path.slice(0, 1) }, leereBefehle());
  const pos = p.spiel.ship.pos;
  const auto = haltungHalten(p.spiel);
  assert.deepEqual(auto.path, []);
  assert.equal(auto.speed, "schleich");
  assert.equal(auto.emission, "still");
  const q = zugAuswerten(p, null, null);
  assert.deepEqual(q.spiel.ship.pos, pos);
  assert.equal(q.zuege.at(-1)?.autoGejagt, true);
  assert.equal(q.zuege.at(-1)?.autoJaeger, true);
  assert.equal(q.zuege.at(-1)?.jaeger, null);
});

test("Deterministisch und serverseitig nachrechenbar", () => {
  const spiel = (seed: string) => {
    let p = scharf(seed);
    let i = 0;
    while (p.phase === "laufend" && i < 20) {
      const b = leereBefehle();
      for (const s of p.spiel.sides) if (s.chain >= PARTIE.feuerAbKette) b.feuer.push(s.id);
      if (i === 2) b.schein = { vorlage: "suche", richtung: "Osten" };
      p = zugAuswerten(p, i % 4 === 3 ? null : nordwaerts(p.spiel, i % 2 ? "begrenzt" : "still"), i % 5 === 4 ? null : b);
      i++;
    }
    return p;
  };
  const a = spiel("det-1");
  const b = spiel("det-1");
  assert.deepEqual(a, b);
  assert.equal(a.phase, "beendet");
  assert.ok(gleicherVerlauf(a, nachrechnen(a)));
  // Manipulierter Stand fällt beim Nachrechnen auf
  const bad = structuredClone(a);
  bad.spiel.ship.hull = 99;
  assert.ok(!gleicherVerlauf(bad, nachrechnen(bad)));
});

test("Sieg und Wertung beider Seiten", () => {
  let p = scharf("wert-1");
  while (p.phase === "laufend") {
    const b = leereBefehle();
    for (const s of p.spiel.sides) if (s.chain >= 4) b.feuer.push(s.id);
    p = zugAuswerten(p, nordwaerts(p.spiel), b);
  }
  const w = partieWertung(p);
  assert.ok(w.gewertet);
  assert.equal(w.sieger, p.spiel.status === "durchbruch" ? "gejagter" : "jaeger");
  if (w.sieger === "jaeger") assert.ok(w.jaeger.zeilen.some((z) => z.points === PARTIE.wertung.sieg));
  assert.ok(w.jaeger.zeilen.some((z) => /Erste Meldung/.test(z.label)));
  // Salve ins Leere kostet
  const leer = structuredClone(p);
  const rec = leer.spiel.log[0] as GameState["log"][number];
  rec.attacks.push({ turn: 1, by: leer.spiel.threats[2]?.id as string, kind: "flugkoerper", count: 4, hits: 0, lines: [], detail: { anzahl: 4, fehlziel: true, treffer: 0, schaden: 0, ziel: "schiff" } });
  const leere = (q: PartieStand) => partieWertung(q).jaeger.zeilen.find((z) => /ins Leere/.test(z.label))?.points ?? 0;
  assert.equal(leere(leer) - leere(p), -PARTIE.wertung.insLeere);
  // Aufgabe und Abbruch
  const lauf = scharf("wert-2");
  const auf = aufgeben(lauf, "jaeger");
  assert.deepEqual(auf.ende, { sieger: "gejagter", grund: "aufgabe", aufgegeben: "jaeger" });
  assert.equal(partieWertung(auf).jaeger.summe, 0);
  const ab = abbrechen(lauf);
  assert.equal(partieWertung(ab).gewertet, false);
  assert.equal(ab.ende?.sieger, null);
});

test("Aufstellung nach Dienstvorschrift (Frist verstrichen) ist gültig und deterministisch", () => {
  for (const th of PARTIE.schauplaetze)
    for (const stufe of ["leicht", "normal", "schwer"] as const) {
      const p = neuePartie({ seed: `auto-${th}`, stufe, schauplatz: th });
      const a = autoAufstellung(p.spiel.map, stufe, p.optionen.seed);
      assert.ok(a.length >= 2, `${th}/${stufe}`);
      assert.deepEqual(checkAufstellung(p.spiel.map, stufe, a), []);
      assert.deepEqual(a, autoAufstellung(p.spiel.map, stufe, p.optionen.seed));
    }
});
