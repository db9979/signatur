import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignState } from "../src/index.ts";
import {
  RULES,
  applyYard,
  campaignGame,
  newCampaign,
  reloadCost,
  validateYard,
  waffenVorrat,
  yardCost,
  yardStock,
} from "../src/index.ts";

const mitPunkten = (c: CampaignState, p: number): CampaignState => ({ ...c, yardPoints: p });

test("Werft: Vorrat der Waffen jetzt/voll und Nachladen bis zum vollen Vorrat", () => {
  let c = mitPunkten(newCampaign({ seed: "WW", shipClass: "fregatte", equipment: ["seeziel", "ujagd"] }), 10);
  assert.deepEqual(yardStock(c), { seeziel: { jetzt: 2, voll: 2 }, ujagd: { jetzt: 4, voll: 4 }, minen: { jetzt: 0, voll: 0 } });
  assert.match(validateYard(c, { seeziel: 1 }) ?? "", /vollen Vorrat/);
  c = { ...c, ship: { ...c.ship, seeziel: 0, ujagd: 1 } };
  assert.deepEqual(yardStock(c).seeziel, { jetzt: 0, voll: 2 });
  assert.equal(yardCost({ seeziel: 2, ujagd: 3 }), 2 * RULES.campaign.reload.seeziel.punkte + 3 * RULES.campaign.reload.ujagd.punkte);
  assert.equal(validateYard(c, { seeziel: 2, ujagd: 3 }), null);
  assert.match(validateYard(c, { ujagd: 4 }) ?? "", /vollen Vorrat \(1\/4\)/);
  const n = applyYard(c, { seeziel: 2, ujagd: 3 });
  assert.equal(n.yardPoints, 10 - yardCost({ seeziel: 2, ujagd: 3 }));
  assert.deepEqual([n.ship.seeziel, n.ship.ujagd], [2, 4]);
  // die nächste Fahrt übernimmt den Vorrat
  const g = campaignGame(n);
  assert.equal(waffenVorrat(g.ship, "seeziel", RULES), 2);
  assert.equal(waffenVorrat(g.ship, "ujagd", RULES), 4);
});

test("Werft: Minen kosten je angefangene zwei Stück einen Punkt, nur für das U-Boot mit Minen", () => {
  assert.equal(reloadCost("minen", 1), 1);
  assert.equal(reloadCost("minen", 2), 1);
  assert.equal(reloadCost("minen", 3), 2);
  let u = mitPunkten(newCampaign({ seed: "WU", shipClass: "uboot", equipment: ["ubMinen"] }), 5);
  u = { ...u, ship: { ...u.ship, minen: 0 } };
  assert.equal(validateYard(u, { minen: 3 }), null);
  assert.equal(applyYard(u, { minen: 3 }).ship.minen, 3);
  assert.equal(applyYard(u, { minen: 3 }).yardPoints, 3);
  const k = mitPunkten(newCampaign({ seed: "WK", shipClass: "korvette" }), 5);
  assert.match(validateYard(k, { minen: 1 }) ?? "", /U-Boot/);
  assert.match(validateYard(k, { seeziel: 1 }) ?? "", /Ausrüstung/);
  assert.match(validateYard(k, { ujagd: 1 }) ?? "", /Leichttorpedos/);
});

test("Werft: Einbau bringt den Vorrat der Ausrüstung, Ausbau kappt ihn; Nachladen im selben Auftrag", () => {
  let c = mitPunkten(newCampaign({ seed: "WE", shipClass: "korvette" }), 10);
  assert.equal(yardStock(c).seeziel.voll, 0);
  // Einbau und Nachladen zugleich ist unnötig: der Einbau bringt den vollen Vorrat
  assert.match(validateYard(c, { add: ["seeziel"], seeziel: 1 }) ?? "", /vollen Vorrat \(2\/2\)/);
  c = applyYard(c, { add: ["seeziel"] });
  assert.equal(waffenVorrat(campaignGame(c).ship, "seeziel", RULES), 2);
  c = { ...c, ship: { ...c.ship, seeziel: 1 } };
  const aus = applyYard(c, { remove: ["seeziel"] });
  assert.equal(aus.ship.seeziel, 0);
  const wieder = applyYard(mitPunkten(aus, 10), { add: ["seeziel"] });
  assert.equal(wieder.ship.seeziel, 2);
  // Fregatte: Leichttorpedos verbraucht, Ausrüstung bringt +2
  let f = mitPunkten(newCampaign({ seed: "WF", shipClass: "fregatte" }), 10);
  f = { ...f, ship: { ...f.ship, ujagd: 0 } };
  assert.equal(applyYard(f, { add: ["ujagd"] }).ship.ujagd, 2);
  assert.equal(applyYard(f, { add: ["ujagd"], ujagd: 2 }).ship.ujagd, 4);
});

test("Werft: alte Stände ohne Waffenfelder bleiben ohne Felder", () => {
  const c = mitPunkten(newCampaign({ seed: "WA", shipClass: "fregatte" }), 5);
  const n = applyYard(c, { repair: 0, decoys: 1 });
  assert.equal(n.ship.ujagd, undefined);
  assert.equal(n.ship.seeziel, undefined);
});
