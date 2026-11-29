// 0.8.0 in der Oberfläche: Rollennamen je Art, Gemeinsam-Sicht mit Datenlink (Partner-Meldungen ändern die eigene Kette
// nicht, Datenlink-Marken taugen nicht als Waffenziel), Abstrahlung +1 in der Signaturvorschau.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GemeinsamStand, Orders } from "../src/core.ts";
import { RULES, gemeinsamSicht, neueGemeinsam, partnerKI, signatures, waehleGemeinsamSchiff, waffenZiele, zugGemeinsam } from "../src/core.ts";
import { knownChains } from "../src/lage/wissen.ts";
import { mitGegen, rollenName } from "../src/konto/partien.ts";

test("Rollennamen je Art", () => {
  assert.equal(rollenName("ujagd", "gejagter"), "U-Boot");
  assert.equal(rollenName("ujagd", "jaeger"), "U-Jäger");
  assert.equal(rollenName("jagd", "gejagter"), "Gejagter");
  assert.equal(rollenName("gemeinsam", "geleitschutz"), "Geleitschutz");
  assert.equal(mitGegen("gemeinsam"), "mit");
  assert.equal(mitGegen("jagd"), "gegen");
});

test("Gemeinsam mit Datenlink: eigene Kette bleibt eigene, Partner-Marken sind kein Waffenziel", () => {
  let g: GemeinsamStand = neueGemeinsam({ seed: "app-gm", stufe: "schwer", schauplatz: "kueste", mission: "durchbruch2" });
  g = waehleGemeinsamSchiff(g, "geleitschutz", "fregatte", ["seeziel"]);
  g = waehleGemeinsamSchiff(g, "partner", "korvette", ["seeziel"]);
  for (let i = 0; i < 6 && g.phase === "laufend"; i++) {
    const o = (r: "geleitschutz" | "partner"): Orders => ({ ...partnerKI(g.fahrten[r], RULES), emission: "frei", datenlink: true });
    g = zugGemeinsam(g, { geleitschutz: g.fahrten.geleitschutz.status === "laufend" ? { orders: o("geleitschutz") } : null, partner: g.fahrten.partner.status === "laufend" ? { orders: o("partner") } : null });
    const v = gemeinsamSicht(g, "partner", "x");
    const ohne = gemeinsamSicht({ ...g, zuege: g.zuege.map((z) => ({ ...z, link: false })) }, "partner", "x");
    assert.deepEqual(knownChains(v.lage).map((k) => k.stage), knownChains(ohne.lage).map((k) => k.stage), "Partner-Meldungen ändern die eigene Kette nicht");
    const dl = new Set(v.lage.marks.filter((m) => m.id.startsWith("dl-")).map((m) => m.id));
    assert.ok(!waffenZiele(v.lage, "seeziel", RULES).some((m) => dl.has(m.id)));
  }
  const s = g.fahrten.geleitschutz;
  const base: Orders = { ...partnerKI(s, RULES), emission: "begrenzt" };
  assert.equal(signatures(s.ship, { ...base, datenlink: true }, { night: false, weather: "klar" }, RULES).abstrahlung, signatures(s.ship, base, { night: false, weather: "klar" }, RULES).abstrahlung + 1);
});
