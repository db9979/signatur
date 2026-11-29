// Glossar (docs/GLOSSAR.md): App-Texte, Startseiten, Mail-Vorlagen und die Anleitung (docs/anleitung/src) verwenden
// einen Namen je Sache.
// Quelltexte (Zeichenketten, JSX-Text, HTML) und – falls vorhanden – das gebaute Bundle in dist/.
import { test } from "node:test";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { WURZEL, leseGlossar, pruefe, zeige } from "../../../scripts/glossar.ts";

test("App und Server: keine verbotenen Varianten in sichtbaren Texten", () => {
  const treffer = pruefe(["apps/signatur/src", "apps/signatur/index.html", "apps/signatur/tafel.html", "apps/server/src"]);
  assert.equal(treffer.length, 0, `Glossar verletzt:\n${treffer.map(zeige).join("\n")}`);
});

test("Anleitung: keine verbotenen Varianten in Kapiteln und Bausteinen", (t) => {
  // Im Container-Bau liegt docs/anleitung nicht bei – dort prüft der Test nur App und Server.
  if (!existsSync(new URL("../../../docs/anleitung/src", import.meta.url))) return t.skip("docs/anleitung fehlt (Container-Bau)");
  const treffer = pruefe(["docs/anleitung/src"]);
  assert.equal(treffer.length, 0, `Glossar verletzt:\n${treffer.map(zeige).join("\n")}`);
});

test("Gebautes Bundle (falls gebaut): keine verbotenen Varianten in Zeichenketten", (t) => {
  const dist = path.join(WURZEL, "apps/signatur/dist/assets");
  if (!fs.existsSync(dist)) return t.skip("kein Build vorhanden");
  const varianten = leseGlossar();
  const funde: string[] = [];
  for (const f of fs.readdirSync(dist).filter((n) => n.endsWith(".js"))) {
    const js = fs.readFileSync(path.join(dist, f), "utf8");
    // nur Zeichenketten-Inhalte (Bundle ist minifiziert: Kommentare sind entfernt)
    for (const m of js.matchAll(/"((?:[^"\\\n]|\\.){3,})"|`((?:[^`\\]|\\.){3,})`/g)) {
      const s = m[1] ?? m[2] ?? "";
      if (!/[äöüÄÖÜß ]/.test(s)) continue; // deutsche Anzeigetexte, keine Bezeichner
      for (const v of varianten) if (v.muster.test(s) && s !== "Funkpeilung") funde.push(`${f}: „${v.roh}“ in ${s.slice(0, 100)}`);
    }
  }
  assert.deepEqual(funde, []);
});
