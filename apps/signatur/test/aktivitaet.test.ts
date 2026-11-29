// Lebendige Marken: Tätigkeiten nur aus Spielerwissen (Peilungen, Meldungen, Sichtungen), nie aus der wahren Lage.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { BearingLine, GameState, Mark, Message } from "../src/core.ts";
import { RULES, defaultOrders, newGame, resolveTurn } from "../src/core.ts";
import { knownActivity, truthActivity } from "../src/lage/aktivitaet.ts";

const mark = (id: string, kind: Mark["kind"], c: number, r: number, source: Mark["source"], turn: number, variant?: Mark["variant"]): Mark => ({ id, kind, label: id, pos: { c, r }, source, turn, ...(variant ? { variant } : {}) });

function know(p: { marks: Mark[]; messages?: Message[]; bearings?: BearingLine[]; turn?: number; to?: { c: number; r: number } }) {
  const s = {
    messages: p.messages ?? [],
    bearings: p.bearings ?? [],
    log: [{ to: p.to ?? { c: 3, r: 8 } }] as unknown as GameState["log"],
    turn: p.turn ?? 2,
    status: "laufend" as const,
  };
  return knownActivity(s, p.marks);
}

test("ohne Hinweis bleibt jede Marke ruhig – auch ein vermutetes Radar", () => {
  const a = know({ marks: [mark("r", "kuestenradar", 3, 2, "lagebrief", 0), mark("b", "batterie", 6, 2, "lagebrief", 0)] });
  assert.equal(a.size, 0);
});

test("ESM-Peilung „Radar“ lässt das passende Radar tasten, nicht das in anderer Richtung", () => {
  const marks = [mark("nord", "kuestenradar", 3, 2, "lagebrief", 0), mark("ost", "kuestenradar", 8, 8, "lagebrief", 0)];
  const a = know({ marks, bearings: [{ turn: 1, from: { c: 3, r: 8 }, bearing: 2, label: "Radar" }] });
  assert.equal(a.get("nord"), "tastet");
  assert.equal(a.has("ost"), false);
});

test("Sichtung des letzten Zugs: Schnellboot in Fahrt, Fischer in der Dünung; alte Sichtung ruhig", () => {
  const a = know({ marks: [mark("s", "schnellboot", 4, 4, "radar", 1), mark("f", "fischer", 5, 5, "sicht", 1), mark("alt", "schnellboot", 2, 2, "radar", 0)] });
  assert.equal(a.get("s"), "fahrt");
  assert.equal(a.get("f"), "duenung");
  assert.equal(a.has("alt"), false);
});

test("Anflug mit Quelle und Peilung: die Batterie in dieser Richtung feuert", () => {
  const messages: Message[] = [{ turn: 1, level: "gefahr", text: "ANFLUG", event: { art: "anflug", zug: 1, quelle: "Flugkörperbatterie", peilung: 0 } }];
  const a = know({ marks: [mark("b", "batterie", 3, 1, "lagebrief", 0), mark("b2", "batterie", 9, 9, "lagebrief", 0)], messages });
  assert.equal(a.get("b"), "feuert");
  assert.equal(a.has("b2"), false);
});

test("gehörtes Aktivsonar mit Ort: diese Marke pingt", () => {
  const messages: Message[] = [{ turn: 1, level: "gefahr", text: "Aktivsonar", event: { art: "aktivsonar", zug: 1, quelle: "U-Jagd-Fregatte", hex: { c: 6, r: 3 } } }];
  const a = know({ marks: [mark("x", "schnellboot", 6, 3, "sonar", 1, "ujagdfregatte")], messages });
  assert.equal(a.get("x"), "sonar");
});

test("echte Fahrt: Tätigkeiten nur für sichtbare Marken, wahre Lage zeigt lebende Einheiten aktiv", () => {
  let s = newGame({ seed: "Kimm-146", difficulty: "normal", shipClass: "korvette" }, RULES);
  s = resolveTurn(s, { ...defaultOrders(), path: [] }, RULES);
  const { messages, bearings, log, turn, status } = s;
  const a = knownActivity({ messages, bearings, log, turn, status }, s.marks);
  for (const id of a.keys()) assert.ok(s.marks.some((m) => m.id === id));
  const t = truthActivity(s);
  for (const id of t.keys()) assert.ok(s.threats.find((x) => x.id === id)?.alive);
});
