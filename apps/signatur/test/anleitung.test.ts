// Die eingecheckte Anleitung (public/anleitung, erzeugt mit `npm run anleitung`) muss zur Version des Spiels passen.
// Schlägt dieser Test nach einer Versionserhöhung fehl: vor dem Release `npm run anleitung` ausführen und das neue
// PDF mit einchecken.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const dir = new URL("../public/anleitung/", import.meta.url);
const pkg = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8")) as { version: string };

test("Anleitung (PDF) liegt bei und passt zur Version des Spiels", () => {
  const pdf = new URL("signatur-anleitung.pdf", dir);
  const json = new URL("signatur-anleitung.json", dir);
  assert.ok(existsSync(pdf) && existsSync(json), "Anleitung fehlt – `npm run anleitung` ausführen");
  const meta = JSON.parse(readFileSync(json, "utf8")) as { version: string; seiten: number; sha256: string; bytes: number; nachreichenFuer?: string };
  // Ausnahme nur ausdrücklich: Release ohne neue Anleitung, die mit der nächsten Version nachgereicht wird.
  if (meta.nachreichenFuer !== pkg.version) assert.equal(meta.version, pkg.version, `Anleitung ist für ${meta.version}, das Spiel ist ${pkg.version} – vor dem Release \`npm run anleitung\` ausführen`);
  const buf = readFileSync(pdf);
  assert.equal(buf.subarray(0, 5).toString("latin1"), "%PDF-", "keine PDF-Datei");
  assert.equal(buf.length, meta.bytes, "PDF und Begleitdatei passen nicht zusammen – `npm run anleitung` erneut ausführen");
  assert.equal(createHash("sha256").update(buf).digest("hex"), meta.sha256, "PDF wurde nach dem Erzeugen verändert – `npm run anleitung` erneut ausführen");
  assert.ok(meta.seiten >= 40, `Anleitung hat nur ${meta.seiten} Seiten`);
});
