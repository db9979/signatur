// 0.7.0: Kein Wissensleck in beide Richtungen. Der Jäger sieht nur gegnerisches Wissen (nie den wahren Ort des
// Schiffs, seine Befehle oder Signatur), der Gejagte nur Spielerwissen (keine Einheiten, Würfe, Ketten, kein Wetterplan).
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GameState, Hex, Orders, PartieStand } from "../src/index.ts";
import { RULES, allowedSpeeds, defaultOrders, envOf, gejagtSicht, jaegerSicht, key, leereBefehle, neuePartie, planPath, platzFelder, reachable, stelleAuf, waehleSchiff, zugAuswerten } from "../src/index.ts";

function partie(seed: string): PartieStand {
  let p = neuePartie({ seed, stufe: "normal", schauplatz: "kueste" });
  const m = p.spiel.map;
  const f = (art: Parameters<typeof platzFelder>[1], i: number) => platzFelder(m, art)[i] as Hex;
  p = stelleAuf(p, [
    { art: "kuestenradar", pos: f("kuestenradar", 2) },
    { art: "peilstation", pos: f("peilstation", 5) },
    { art: "fischer", pos: f("fischer", 9) },
    { art: "schnellboot", pos: f("schnellboot", 4) },
    { art: "aufklaerer", pos: f("aufklaerer", 1) },
  ]);
  return waehleSchiff(p, "korvette", ["ram"]);
}

function zug(g: GameState, i: number): Orders {
  const speed = i % 2 && allowedSpeeds(g.ship, RULES, envOf(g)).includes("marsch") ? "marsch" : "schleich";
  const t = reachable(g, speed, RULES).sort((x, y) => x.r - y.r)[i % 3];
  return { ...defaultOrders(), speed, emission: i % 3 === 0 ? "frei" : "still", path: t ? (planPath(g, t, speed, RULES) ?? []) : [] };
}

function verlauf(seed: string, n = 8): PartieStand[] {
  const out = [partie(seed)];
  for (let i = 0; i < n; i++) {
    const p = out[out.length - 1] as PartieStand;
    if (p.phase !== "laufend") break;
    out.push(zugAuswerten(p, zug(p.spiel, i), { ...leereBefehle(), ...(i === 1 ? { schein: { vorlage: "gemeldet" as const } } : {}) }));
  }
  return out;
}

const VERBOTEN_JAEGER = ["ship", "sigs", "orders", "track", "briefErrors", "envPlan", "rng", "brief", "forecast", "marks", "bearings", "messages", "equipment", "hull", "heading", "falseReport", "roll", "need", "causes"];

function keys(x: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(x)) for (const v of x) keys(v, out);
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
    out.add(k);
    keys(v, out);
  }
  return out;
}

test("Jäger-Sicht: kein Feld des eigenen Schiffs, keine Befehle, keine Würfe", () => {
  for (const seed of ["leck-1", "leck-2", "leck-3"]) {
    for (const p of verlauf(seed)) {
      const js = jaegerSicht(p);
      const ks = keys(js);
      for (const k of VERBOTEN_JAEGER) assert.ok(!ks.has(k), `${seed}: Jäger-Sicht enthält „${k}“`);
    }
  }
});

test("Jäger-Sicht: wahrer Ort des Schiffs nur, wenn ein eigener Sensor ihn geortet hat", () => {
  for (const seed of ["ort-1", "ort-2", "ort-3", "ort-4"]) {
    const all = verlauf(seed, 10);
    const last = all[all.length - 1] as PartieStand;
    const js = jaegerSicht(last);
    // jede Ortung entspricht einem Kontakt des Kerns in diesem Zug (wahrer Ort des Gesehenen) oder einer Meldung
    for (const k of js.kontakte) {
      const rec = last.spiel.log[k.zug - 1];
      const c = rec?.contacts.find((x) => x.threatId === k.einheit && x.hit);
      assert.ok(c, `${seed}: Kontakt ohne Treffer im Kern`);
      if (k.art === "ortung") assert.equal(key(k.pos as Hex), key(c?.at as Hex));
      if (k.art === "meldung") assert.equal(key(k.pos as Hex), key(c?.reported as Hex));
      if (k.art === "peilung") assert.equal(k.pos, undefined);
    }
    // Züge ohne Treffer liefern keinen Kontakt
    for (const rec of last.spiel.log) if (!rec.contacts.some((c) => c.hit)) assert.ok(!js.kontakte.some((k) => k.zug === rec.turn));
    // die Fahrspur ist nicht ablesbar: Orte ohne Ortung kommen in der Sicht nicht vor
    const text = JSON.stringify({ ...js, map: null, einheiten: null });
    const seen = new Set(js.kontakte.flatMap((k) => (k.pos ? [key(k.pos)] : [])));
    for (const s of js.seiten) {
      if (s.vermutet) seen.add(key(s.vermutet.pos));
      if (s.meldung) seen.add(key(s.meldung.pos));
    }
    for (const rec of last.spiel.log) {
      const h = rec.to;
      if (seen.has(key(h)) || (h.c === js.start.c && h.r === js.start.r)) continue;
      assert.ok(!text.includes(`"pos":{"c":${h.c},"r":${h.r}}`), `${seed}: Schiffsort ${key(h)} ohne Ortung in der Jäger-Sicht`);
    }
  }
});

test("Jäger-Sicht: keine Scheinmeldung als Meldung des Gejagten, wohl aber als eigener Eintrag", () => {
  const all = verlauf("schein-sicht", 4);
  const js = jaegerSicht(all[all.length - 1] as PartieStand);
  assert.ok(js.meldungen.some((m) => m.text === "Scheinmeldung abgesetzt."));
  assert.ok(!js.meldungen.some((m) => m.text.includes("Funkspruch abgefangen")));
});

test("Gejagten-Sicht: keine Einheiten, Ketten, Würfe, kein Wetterplan, kein Seed", () => {
  for (const seed of ["gl-1", "gl-2"]) {
    for (const p of verlauf(seed)) {
      const g = gejagtSicht(p, "partie-7");
      assert.equal(g.seed, "partie-7");
      assert.equal(g.rng, 0);
      assert.deepEqual(g.threats, []);
      assert.deepEqual(g.sides, []);
      assert.deepEqual(g.briefErrors, []);
      assert.ok(g.envPlan.every((e) => e.from <= g.turn));
      for (const t of g.log) {
        assert.deepEqual(t.contacts, []);
        assert.deepEqual(t.chains, {});
        assert.deepEqual(t.threatPos, {});
        assert.deepEqual(t.views, {});
        assert.deepEqual(t.events, []);
        assert.equal(t.enemy, undefined);
        assert.ok(t.mines.every((m) => m.hit));
        assert.ok(t.attacks.every((a) => a.by === "spieler" || a.by === "gegner"));
      }
      // keine ID einer gegnerischen Einheit (außer eigenen Sichtungen) im Spielstand des Gejagten
      const text = JSON.stringify({ ...g, log: g.log.map((t) => ({ ...t, sightings: [] })), marks: [], messages: [] });
      for (const t of p.spiel.threats) assert.ok(!text.includes(`"${t.id}"`), `${seed}: ${t.id} im Spielstand des Gejagten`);
      // wahre Orte der Einheiten stehen nirgends (außer in eigenen Marken, Lagebrief-Marken sind unscharf)
      const noMarks = JSON.stringify({ ...g, marks: [], map: null, messages: [], bearings: [], ship: null, log: g.log.map((t) => ({ ...t, from: null, to: null, orders: null })) });
      for (const t of p.spiel.threats) if (t.type !== "minenfeld") assert.ok(!noMarks.includes(`{"c":${t.pos.c},"r":${t.pos.r}}`), `${seed}: Ort von ${t.id}`);
    }
  }
});

test("Gejagten-Sicht: die Scheinmeldung gleicht einer echten abgefangenen Meldung", () => {
  const all = verlauf("schein-gl", 3);
  const g = gejagtSicht(all[all.length - 1] as PartieStand, "p");
  const m = g.messages.find((x) => x.turn === 2 && x.text.includes("Funkspruch abgefangen"));
  assert.ok(m);
  assert.deepEqual(Object.keys(m ?? {}).sort(), ["event", "level", "text", "turn"]);
  assert.deepEqual(m?.event, { art: "funkspruch", zug: 2 });
});

test("Gejagten-Sicht: Positivliste – unbekannte und wahre Felder (ersatz, verluste, ereignisse) bleiben draußen (N1)", () => {
  const all = verlauf("schein-gl", 3);
  const p = all[all.length - 1] as PartieStand;
  const spiel = { ...p.spiel, ersatz: [{ id: "ersatz-x", unit: "aufklaerer", zug: 5, side: "nord", row: 3 }], verluste: [], geheim: 42 } as unknown as PartieStand["spiel"];
  const g = gejagtSicht({ ...p, spiel }, "p") as unknown as Record<string, unknown>;
  assert.equal(g.ersatz, undefined);
  assert.equal(g.verluste, undefined);
  assert.equal(g.geheim, undefined, "neues Feld wird nicht durchgereicht");
  assert.equal(g.ereignisse, undefined);
  assert.equal(g.seed, "p");
  assert.deepEqual(g.sides, []);
});
