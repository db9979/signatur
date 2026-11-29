// Start-Token der Tagesfahrt im Spiel (M4): beim Auslaufen geholt, je Tag gemerkt, neuer Versuch vergisst das alte,
// Einreichen schickt es mit; ohne Anmeldung (401) still ohne Token.
import { test } from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
let antwort: { status: number; body: unknown } = { status: 200, body: {} };
let aufrufe = 0;
(globalThis as Record<string, unknown>).fetch = async () => {
  aufrufe++;
  return { ok: antwort.status < 400, status: antwort.status, json: async () => antwort.body } as Response;
};
const { tagesToken, tagesTokenHolen, tagesTokenVergessen, tageslisteGrund } = await import("../src/konto/tagesToken.ts");

test("Tages-Token: holen, merken, nicht doppelt, vergessen; ohne Anmeldung still", async () => {
  antwort = { status: 401, body: { error: "Bitte anmelden." } };
  await tagesTokenHolen("2026-11-29");
  assert.equal(tagesToken("2026-11-29"), null);
  antwort = { status: 200, body: { token: "7.abc", day: "2026-11-29", first: true } };
  await tagesTokenHolen("2026-11-29");
  assert.equal(tagesToken("2026-11-29"), "7.abc");
  const n = aufrufe;
  await tagesTokenHolen("2026-11-29");
  assert.equal(aufrufe, n, "vorhandenes Token wird nicht neu geholt");
  tagesTokenVergessen("2026-11-29");
  assert.equal(tagesToken("2026-11-29"), null);
  assert.match(tageslisteGrund("ohne"), /ohne Anmeldung oder offline/);
  assert.match(tageslisteGrund("wiederholt"), /erster Versuch/);
});
