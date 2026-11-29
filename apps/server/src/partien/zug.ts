// Schritte einer Partie je Art: wer gerade handeln muss, Aufstellung, Schiffswahl, Befehle prüfen, Zug auswerten und
// der automatische Schritt bei Fristablauf (VORLAGE-MEHRSPIELER 6: Gejagter hält Haltung, Jäger/Partner → KI).
import type { Aufstellung, EquipKey, GemeinsamBefehl, GemeinsamRolle, JaegerBefehle, Orders, PartieStand, Rolle, ShipClass } from "../core.ts";
import {
  RULES,
  aktiveRollen,
  autoAufstellung,
  checkGemeinsamBefehl,
  checkJaegerBefehle,
  erlaubteSchiffe,
  istGemeinsam,
  stelleAuf,
  validateOrders,
  waehleGemeinsamSchiff,
  waehleSchiff,
  zugAuswerten,
  zugGemeinsam,
} from "../core.ts";
import { HttpError } from "../http.ts";
import type { Stand } from "./arten.ts";
import { parseBefehle, parseGemeinsam, parseOrders } from "./eingabe.ts";

/** Rollen, die im aktuellen Schritt handeln müssen (ohne die, die schon abgegeben haben). */
export function pendingRollen(p: Stand, abgegeben: Set<Rolle>): Rolle[] {
  if (istGemeinsam(p)) {
    if (p.phase === "ausruestung") return (["geleitschutz", "partner"] as GemeinsamRolle[]).filter((r) => !p.schiffe[r]);
    return aktiveRollen(p).filter((r) => !abgegeben.has(r));
  }
  if (p.phase === "aufstellung") return ["jaeger"];
  if (p.phase === "ausruestung") return ["gejagter"];
  if (p.phase !== "laufend") return [];
  return (["jaeger", "gejagter"] as Rolle[]).filter((r) => !abgegeben.has(r));
}

const wrap = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, (e as Error).message);
  }
};

export function aufstellen(p: Stand, rolle: Rolle, a: Aufstellung): Stand {
  if (istGemeinsam(p)) throw new HttpError(409, "In dieser Partie stellt die KI die Küste auf.");
  if (rolle !== "jaeger") throw new HttpError(403, "Das darf nur der Jäger.");
  if (p.phase !== "aufstellung") throw new HttpError(409, "Die Aufstellung ist schon abgeschlossen.");
  return wrap(() => stelleAuf(p, a, RULES));
}

export function schiffWahl(p: Stand, rolle: Rolle, cls: ShipClass, eq: EquipKey[]): Stand {
  if (p.phase !== "ausruestung") throw new HttpError(409, "Schiffswahl ist gerade nicht möglich.");
  if (istGemeinsam(p)) {
    if (rolle !== "geleitschutz" && rolle !== "partner") throw new HttpError(403, "Diese Rolle gehört nicht zu dieser Partie.");
    return wrap(() => waehleGemeinsamSchiff(p, rolle, cls, eq, RULES));
  }
  if (rolle !== "gejagter") throw new HttpError(403, "Das darf nur der Gejagte.");
  return wrap(() => waehleSchiff(p, cls, eq, RULES));
}

/** Rohbefehl eines Spielers lesen und nach den Regeln prüfen (die Grenze zum Netz). */
export function pruefeBefehl(p: Stand, rolle: Rolle, raw: unknown): Orders | JaegerBefehle | GemeinsamBefehl {
  if (istGemeinsam(p)) {
    const r = rolle as GemeinsamRolle;
    const b = parseGemeinsam(raw, p.fahrten[r].ship.cls === "uboot");
    const err = checkGemeinsamBefehl(p, r, b, RULES);
    if (err) throw new HttpError(400, err);
    return b;
  }
  if (rolle === "gejagter") {
    const o = parseOrders(raw, { uboot: p.spiel.ship.cls === "uboot" });
    const err = validateOrders(p.spiel, o, RULES);
    if (err) throw new HttpError(400, err);
    return o;
  }
  const b = parseBefehle(raw);
  const err = checkJaegerBefehle(p, b, RULES);
  if (err) throw new HttpError(400, err);
  return b;
}

/** Zug auswerten. `given`: abgegebene Befehle je Rolle; `auto`: Rollen mit abgelaufener Frist. Liefert den neuen Stand
 *  und je automatisch gegebener Rolle den Befehl, der für sie galt (für das Protokoll). */
export function auswerten(p: Stand, given: Map<Rolle, unknown>, auto: Set<Rolle>): { next: Stand; autoBefehle: Map<Rolle, unknown> } {
  const autoBefehle = new Map<Rolle, unknown>();
  if (istGemeinsam(p)) {
    const e: Partial<Record<GemeinsamRolle, GemeinsamBefehl | null>> = {};
    for (const r of aktiveRollen(p)) e[r] = auto.has(r) ? null : ((given.get(r) as GemeinsamBefehl | undefined) ?? null);
    const next = zugGemeinsam(p, e, RULES);
    const z = next.zuege[next.zuege.length - 1];
    for (const r of z?.auto ?? []) autoBefehle.set(r, { orders: z?.befehle[r] ?? null });
    return { next, autoBefehle };
  }
  const o = auto.has("gejagter") ? null : ((given.get("gejagter") as Orders | undefined) ?? null);
  const b = auto.has("jaeger") ? null : ((given.get("jaeger") as JaegerBefehle | undefined) ?? null);
  const next = zugAuswerten(p, o, b, RULES);
  const z = next.zuege[next.zuege.length - 1];
  if (!o) autoBefehle.set("gejagter", z?.gejagt ?? null);
  if (!b) autoBefehle.set("jaeger", null);
  return { next, autoBefehle };
}

/** Frist der Aufstellung bzw. Schiffswahl verstrichen: nach Dienstvorschrift. */
export function fristVorbereitung(p: Stand, late: Rolle[]): Stand {
  if (istGemeinsam(p)) {
    let g = p;
    for (const r of late as GemeinsamRolle[]) if (!g.schiffe[r]) g = waehleGemeinsamSchiff(g, r, erlaubteSchiffe(g.optionen, r)[0] as ShipClass, [], RULES);
    return g;
  }
  const q = p as PartieStand;
  if (q.phase === "aufstellung") return stelleAuf(q, autoAufstellung(q.spiel.map, q.optionen.stufe, q.optionen.seed, q.art), RULES);
  return waehleSchiff(q, q.art === "ujagd" ? "uboot" : "korvette", [], RULES);
}
