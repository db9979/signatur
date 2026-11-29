// Lehren aus der Fahrt (0.6.0): konstruierte Fahrtprotokolle → erwartete Lehren und Lob.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { AttackRecord, ContactRecord, GameState, Orders, TurnRecord } from "../src/index.ts";
import { RULES, defaultOrders, lessonsFor, newGame, resolveTurn } from "../src/index.ts";
import { STRATEGIES } from "../sim/strategies.ts";

const base = (): GameState => {
  const s = newGame({ seed: "lehre-1", difficulty: "normal", shipClass: "korvette" }, RULES);
  s.briefErrors = [];
  return s;
};

function contact(turn: number, threatId: string, type: ContactRecord["type"], sig: ContactRecord["sig"], hit = true, extra: Partial<ContactRecord> = {}): ContactRecord {
  return { turn, threatId, type, side: "kueste", sig, value: 4, dist: 3, need: 7, prob: 0.5, roll: 8, hit, aspect: null, causes: [], ...extra };
}

function rec(turn: number, o: Partial<Orders> = {}, x: Partial<TurnRecord> = {}): TurnRecord {
  const h = { c: 4, r: 12 - turn };
  return {
    turn,
    from: { c: 4, r: 13 - turn },
    to: h,
    orders: { ...defaultOrders(), path: [h], ...o },
    sigs: { radar: 3, ir: 3, akustik: 3, magnetik: 3, sicht: 2, abstrahlung: 3 },
    contacts: [],
    chains: { kueste: 0 },
    events: [],
    attacks: [],
    env: { night: false, weather: "klar" },
    mines: [],
    views: {},
    threatPos: { "kuestenradar-1": { c: 7, r: 6 }, "peilstation-3": { c: 0, r: 3 }, "uboot-4": { c: 3, r: 5 } },
    alive: {},
    ...x,
  };
}

test("Lehre Abstrahlung: freies Radar und die Peilstation hat dich", () => {
  const s = base();
  s.log = [1, 2, 3, 4, 5, 6].map((t) =>
    rec(t, { emission: "frei" }, { contacts: t >= 3 ? [contact(t, "peilstation-3", "peilstation", "abstrahlung")] : [], chains: { kueste: t >= 3 ? 2 : 0 } }),
  );
  s.status = "durchbruch";
  const l = lessonsFor(s, RULES);
  const a = l.lehren.find((x) => x.art === "abstrahlung");
  assert.ok(a);
  assert.equal(a.zug, 3);
  assert.match(a.text, /Dein Radar sendete 6 Züge; die Peilstation hatte dich ab Zug 3\./);
  assert.match(a.hilfe, /begrenzt/);
  assert.equal(a.wirkung, 4 + 2);
});

test("Lehre Fahrt: Äußerste Fahrt und Akustik-Kontakte", () => {
  const s = base();
  s.log = [1, 2, 3, 4, 5, 6].map((t) => rec(t, { speed: t >= 5 ? "aeusserste" : "marsch" }, { contacts: t >= 5 ? [contact(t, "uboot-4", "uboot", "akustik")] : [] }));
  const a = lessonsFor(s, RULES).lehren.find((x) => x.art === "fahrt");
  assert.ok(a);
  assert.equal(a.text, "Bei Äußerster Fahrt hörte dich das U-Boot in Zug 5 und 6.");
});

test("Lehre Breitseite nur bei bekanntem Sensor (Lagebrief-Marke)", () => {
  const s = base();
  s.marks = [{ id: "brief-0", kind: "kuestenradar", label: "Radar?", pos: { c: 7, r: 5 }, source: "lagebrief", turn: 0 }];
  s.log = [rec(1), rec(2), rec(3), rec(4, {}, { contacts: [contact(4, "kuestenradar-1", "kuestenradar", "radar", true, { aspect: "breit" })], chains: { kueste: 1 } })];
  const a = lessonsFor(s, RULES).lehren.find((x) => x.art === "breitseite");
  assert.ok(a);
  assert.match(a.text, /^Zug 4: Breitseite zum Küstenradar in Peilung \d{3}/);
  assert.deepEqual(a.hex, { c: 7, r: 6 });
  s.marks = [];
  assert.equal(lessonsFor(s, RULES).lehren.find((x) => x.art === "breitseite"), undefined);
});

test("Lehre Haken: nach der Meldung kein Haken, dann Anflug", () => {
  const s = base();
  const att: AttackRecord = { turn: 8, by: "batterie-4", kind: "flugkoerper", count: 4, hits: 1, lines: ["ANFLUG"] };
  s.log = [5, 6, 7, 8].map((t) => rec(t, {}, { chains: { kueste: t === 7 ? 3 : t === 8 ? 4 : 1 }, attacks: t === 8 ? [att] : [] }));
  const a = lessonsFor(s, RULES).lehren.find((x) => x.art === "haken");
  assert.ok(a);
  assert.match(a.text, /Nach der Meldung in Zug 7 hätte ein Haken in Zug 8 die Feuerlösung gebrochen – es gab 1 Treffer\./);
  assert.equal(a.wirkung, 5);
  // Mit Haken in Zug 8 keine Lehre, sondern Lob
  (s.log[3] as TurnRecord).events.push("Haken geschlagen: Meldung ungültig, Kette fällt auf Verfolgen.");
  const l = lessonsFor(s, RULES);
  assert.equal(l.lehren.find((x) => x.art === "haken"), undefined);
  assert.equal(l.lob.art, "haken_gut");
});

test("Lehre Abwehr: Täuschkörper bei hohem Radar", () => {
  const s = base();
  const att: AttackRecord = {
    turn: 4,
    by: "batterie-4",
    kind: "flugkoerper",
    count: 2,
    hits: 1,
    lines: [],
    detail: { anzahl: 2, warnzeit: "normal", flugkoerper: [{ fla: null, tk: false, ciws: false, treffer: true }, { fla: null, tk: true, ciws: null, treffer: false }], treffer: 1, schaden: 3, ziel: "schiff" },
  };
  s.log = [rec(4, {}, { attacks: [att], sigs: { radar: 4, ir: 3, akustik: 3, magnetik: 3, sicht: 2, abstrahlung: 3 } })];
  const a = lessonsFor(s, RULES).lehren.find((x) => x.art === "abwehr");
  assert.ok(a);
  assert.equal(a.text, "Zug 4: Täuschkörper wirken bei Radar 4 nur mit 35 % – bei Radar 2 wären es 85 %.");
});

test("Lehre Lagebrief: fehlende Bedrohung erfasste dich", () => {
  const s = base();
  const sb = s.threats.find((t) => t.type === "schnellboot");
  assert.ok(sb);
  s.briefErrors = [{ kind: "fehlt", type: "schnellboot", threatId: sb.id, pos: null }];
  s.log = [rec(1), rec(2, {}, { contacts: [contact(2, sb.id, "schnellboot", "sicht")], threatPos: { [sb.id]: { c: 2, r: 4 } } })];
  const a = lessonsFor(s, RULES).lehren.find((x) => x.art === "lagebrief");
  assert.ok(a);
  assert.equal(a.text, "Der Lagebrief nannte „Schnellboot“ nicht – ab Zug 2 hatte es dich.");
  assert.deepEqual(a.hex, { c: 2, r: 4 });
});

test("Lehre Zeit: Schleichfahrt zu Beginn, Zeit abgelaufen", () => {
  const s = base();
  s.log = Array.from({ length: 12 }, (_, i) => rec(i + 1, { speed: i < 3 ? "schleich" : "marsch" }));
  s.status = "zeit";
  s.ship.pos = { c: 4, r: 3 };
  const l = lessonsFor(s, RULES);
  const a = l.lehren[0];
  assert.ok(a);
  assert.equal(a.art, "zeit");
  assert.match(a.text, /^3 Züge Schleichfahrt oder Liegen zu Beginn kosteten am Ende die Zeit – es fehlten \d+ Hex\.$/);
});

test("Lehren U-Boot: Schnorcheln neben der Fregatte; Sprungschicht im Hinweis", () => {
  const s = newGame({ seed: "lehre-ub", difficulty: "normal", shipClass: "uboot" }, RULES);
  s.briefErrors = [];
  s.layer = true;
  const fr = s.threats.find((t) => t.variant === "ujagdfregatte");
  assert.ok(fr);
  s.log = [rec(9, { snorkel: true, emission: "still" }, { depth: "sehrohr", contacts: [contact(9, fr.id, "schnellboot", "akustik", true, { variant: "ujagdfregatte", channel: "Passivsonar" })], threatPos: { [fr.id]: { c: 3, r: 3 } } })];
  const a = lessonsFor(s, RULES).lehren.find((x) => x.art === "uboot");
  assert.ok(a);
  assert.equal(a.text, "Schnorcheln in Zug 9 neben der U-Jagd-Fregatte: U-Jagd-Fregatte hatte dich (Passivsonar).");
  assert.match(a.hilfe, /Sprungschicht/);
});

test("höchstens drei Lehren, nach Wirkung geordnet; Mine, Nacht und Fischer werden erkannt", () => {
  const s = base();
  s.log = [
    rec(1, { speed: "marsch" }, { env: { night: true, weather: "klar" }, contacts: [contact(1, "fischer-5", "fischer", "sicht")] }),
    rec(2, { speed: "marsch" }, { attacks: [{ turn: 2, by: "minenfeld-6", kind: "mine", count: 1, hits: 1, lines: [] }], mines: [{ turn: 2, threatId: "minenfeld-6", at: { c: 4, r: 10 }, sig: "akustik", value: 4, need: 9, prob: 0.3, roll: 10, hit: true }] }),
    rec(3, { emission: "frei", speed: "aeusserste" }, { contacts: [contact(3, "peilstation-3", "peilstation", "abstrahlung"), contact(3, "uboot-4", "uboot", "akustik")], chains: { kueste: 2 } }),
  ];
  const l = lessonsFor(s, RULES);
  assert.equal(l.lehren.length, 3);
  for (let i = 1; i < l.lehren.length; i++) assert.ok((l.lehren[i - 1] as { wirkung: number }).wirkung >= (l.lehren[i] as { wirkung: number }).wirkung);
  assert.equal(l.lehren[0]?.art, "mine");
  assert.match(l.lehren[0]?.text ?? "", /Mine in Zug 2 bei Marschfahrt ohne Entmagnetisierung\./);
});

test("Lob: Schatten bei erfüllter Fahrt ohne Kette über 1; sonst Ersatz-Lob", () => {
  const s = base();
  s.log = [1, 2, 3, 4, 5].map((t) => rec(t, {}, { chains: { kueste: t === 2 ? 1 : 0 } }));
  s.status = "durchbruch";
  const l = lessonsFor(s, RULES);
  assert.equal(l.lob.art, "schatten");
  assert.deepEqual(l.lehren, []);
  const e = base();
  e.log = [rec(1, {}, { chains: { kueste: 3 } })];
  e.status = "versenkt";
  e.ship.hits = 2;
  assert.equal(lessonsFor(e, RULES).lob.art, "durchgehalten");
});

test("Lehren einer echten Fahrt sind deterministisch und gültig", () => {
  let s = newGame({ seed: "lehre-echt", difficulty: "normal", shipClass: "korvette" }, RULES);
  const race = STRATEGIES["Rennfahrer"];
  assert.ok(race);
  while (s.status === "laufend") s = resolveTurn(s, race(s, RULES), RULES);
  const a = lessonsFor(s, RULES);
  assert.deepEqual(a, lessonsFor(s, RULES));
  assert.ok(a.lehren.length <= 3);
  for (const x of [...a.lehren, a.lob]) {
    assert.ok(x.text.length > 5 && x.hilfe.length > 5);
    assert.ok(x.zug >= 0 && x.zug <= 12);
  }
});
