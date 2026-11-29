// Glossar (docs/GLOSSAR.md): Meldungen und Texte des Spielkerns verwenden einen Namen je Sache.
// Geprüft werden Zeichenketten und Template-Literale in src/ (keine Kommentare, Bezeichner oder Importpfade).
import { test } from "node:test";
import assert from "node:assert/strict";
import { leseGlossar, muster, pruefe, texte, zeige } from "../../../scripts/glossar.ts";

test("Glossar nennt verbotene Varianten für die Pflichtbegriffe", () => {
  const v = leseGlossar();
  const roh = new Set(v.map((x) => x.roh));
  for (const r of ["S-Boot*", "Flugzeug*", "Frachter*", "Emission*", "Flugabwehr-FK", "Kampagne*", "Briefing*", "XP"]) assert.ok(roh.has(r), `fehlt im Glossar: ${r}`);
  for (const x of v) assert.ok(x.begriff.length > 1, `Variante ohne Begriff: ${x.roh}`);
});

test("Muster: ganzes Wort oder Wortanfang", () => {
  assert.ok(muster("S-Boot*").test("zwei S-Boote"));
  assert.ok(!muster("Fla").test("Fla-FK"));
  assert.ok(muster("Fla").test("Fla 2"));
  assert.ok(!muster("Heli").test("Helikon"));
  assert.ok(!muster("Frachter*").test("frachter"), "Groß/klein genau: interne Schlüssel bleiben erlaubt");
});

test("Zerleger findet nur Texte, keine Kommentare", () => {
  const t = texte('// Frachter\nconst a = "Handelsschiff"; /* S-Boot */ const b = `x ${"y"} Fla`; const r = /"/;', false).map((x) => x.text);
  assert.deepEqual(t, ["Handelsschiff", "x ", "y", " Fla"]);
  const j = texte("const e = <p>Ein Frachter {x} und</p>;", true).map((x) => x.text);
  assert.ok(j.includes("Ein Frachter"));
});

test("Spielkern: keine verbotenen Varianten in Meldungen und Texten", () => {
  const treffer = pruefe(["packages/signatur-core/src"]);
  assert.equal(treffer.length, 0, `Glossar verletzt:\n${treffer.map(zeige).join("\n")}`);
});
