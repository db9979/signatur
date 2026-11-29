// Eingaben der Partien prüfen (Grenze zum Netz): Form, Typen, Größen. Die Spielregeln prüft danach der Kern
// (validateOrders, checkAufstellung, checkJaegerBefehle).
import type { Aufstellung, Difficulty, EquipKey, Hex, JaegerBefehle, Orders, ShipClass, TheaterKey } from "../core.ts";
import { JAGD_MITTEL, PARTIE, RICHTUNGEN, SCHEIN_VORLAGEN } from "../core.ts";
import { HttpError } from "../http.ts";

const bad = (what: string): never => {
  throw new HttpError(400, `Ungültige Eingabe: ${what}.`);
};

export function hex(v: unknown, what = "Feld"): Hex {
  if (!v || typeof v !== "object") return bad(what);
  const { c, r } = v as Record<string, unknown>;
  if (typeof c !== "number" || typeof r !== "number" || !Number.isInteger(c) || !Number.isInteger(r) || c < 0 || r < 0 || c > 60 || r > 60) return bad(what);
  return { c, r };
}

function id(v: unknown): string {
  if (typeof v !== "string" || !/^[a-z0-9-]{1,40}$/.test(v)) return bad("Einheit");
  return v;
}

function bool(v: unknown, what: string): boolean {
  if (v === undefined) return false;
  if (typeof v !== "boolean") return bad(what);
  return v;
}

function oneOf<T extends string>(v: unknown, list: readonly T[], what: string): T {
  if (typeof v !== "string" || !list.includes(v as T)) return bad(what);
  return v as T;
}

/** Befehle des Gejagten (Orders). */
export function parseOrders(raw: unknown): Orders {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("Befehle");
  const o = raw as Record<string, unknown>;
  if (!Array.isArray(o.path) || o.path.length > 6) bad("Weg");
  const path = (o.path as unknown[]).map((h) => hex(h, "Weg"));
  const ref = o.refBearing;
  if (ref !== null && ref !== undefined && (typeof ref !== "number" || !Number.isFinite(ref) || ref < 0 || ref > 360)) bad("Bezugspeilung");
  const target = (v: unknown, what: string) => {
    if (v === null || v === undefined) return null;
    if (typeof v !== "string" || v.length > 60) return bad(what);
    return v;
  };
  const out: Orders = {
    path,
    speed: oneOf(o.speed, ["schleich", "marsch", "aeusserste"] as const, "Fahrstufe"),
    emission: oneOf(o.emission, ["frei", "begrenzt", "still"] as const, "Abstrahlung"),
    refBearing: typeof ref === "number" ? ref : null,
    irSuppression: bool(o.irSuppression, "IR-Unterdrückung"),
    darken: bool(o.darken, "Abdunkeln"),
    degauss: bool(o.degauss, "Entmagnetisierung"),
    fightFire: bool(o.fightFire, "Brandbekämpfung"),
    jam: bool(o.jam, "Störsender"),
    heli: bool(o.heli, "Hubschrauber"),
    gunTarget: target(o.gunTarget, "Geschützziel"),
  };
  if (o.repair !== undefined) out.repair = bool(o.repair, "Reparatur");
  // Eigene Waffen (REGELN 21): Luftabwehr, Seezielflugkörper, U-Jagd. Minen legen nur U-Boot (in Partien noch nicht).
  if (o.waffe !== undefined && o.waffe !== null) {
    if (typeof o.waffe !== "object" || Array.isArray(o.waffe)) bad("Waffe");
    const w = o.waffe as Record<string, unknown>;
    out.waffe = { art: oneOf(w.art, ["fla", "seeziel", "ujagd"] as const, "Waffe"), ziel: target(w.ziel, "Waffenziel") };
  }
  if (o.depth !== undefined || o.snorkel !== undefined || (o.torpedoTarget !== undefined && o.torpedoTarget !== null)) bad("U-Boot-Befehle (nur U-Boot)");
  return out;
}

function hexMap(v: unknown, what: string): Record<string, Hex> {
  if (v === undefined) return {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return bad(what);
  const e = Object.entries(v as Record<string, unknown>);
  if (e.length > 12) bad(what);
  return Object.fromEntries(e.map(([k, h]) => [id(k), hex(h, what)]));
}

function ids(v: unknown, what: string): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 20) return bad(what);
  return v.map((x) => (typeof x === "string" && /^[a-z0-9-]{1,40}$/.test(x) ? x : bad(what)));
}

/** Befehle des Jägers. */
export function parseBefehle(raw: unknown): JaegerBefehle {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("Befehle");
  const b = raw as Record<string, unknown>;
  let schein: JaegerBefehle["schein"] = null;
  if (b.schein !== undefined && b.schein !== null) {
    if (typeof b.schein !== "object") bad("Scheinmeldung");
    const s = b.schein as Record<string, unknown>;
    const vorlage = oneOf(s.vorlage, Object.keys(SCHEIN_VORLAGEN) as (keyof typeof SCHEIN_VORLAGEN)[], "Scheinmeldung");
    schein = { vorlage, ...(s.richtung !== undefined && s.richtung !== null ? { richtung: oneOf(s.richtung, RICHTUNGEN, "Richtung") } : {}) };
  }
  return { bewegen: hexMap(b.bewegen, "Bewegung"), kurs: hexMap(b.kurs, "Kurs"), schweigen: ids(b.schweigen, "Schweigen"), feuer: ids(b.feuer, "Feuerbefehl"), schein };
}

/** Aufstellung des Jägers. */
export function parseAufstellung(raw: unknown): Aufstellung {
  if (!Array.isArray(raw) || raw.length > PARTIE.hoechstMittel) return bad("Aufstellung");
  return raw.map((e) => {
    if (!e || typeof e !== "object") return bad("Aufstellung");
    const x = e as Record<string, unknown>;
    const art = oneOf(x.art, JAGD_MITTEL, "Mittel");
    const pos = hex(x.pos);
    if (x.felder === undefined) return { art, pos };
    if (!Array.isArray(x.felder) || x.felder.length > 4) return bad("Felder");
    return { art, pos, felder: x.felder.map((h) => hex(h)) };
  });
}

export function parseSchiff(raw: unknown): { cls: ShipClass; ausruestung: EquipKey[] } {
  if (!raw || typeof raw !== "object") return bad("Schiff");
  const o = raw as Record<string, unknown>;
  const cls = oneOf(o.cls, PARTIE.schiffe, "Schiff");
  if (!Array.isArray(o.ausruestung) || o.ausruestung.length > 12) return bad("Ausrüstung");
  const list = o.ausruestung.map((k) => (typeof k === "string" && /^[a-zA-Z]{2,20}$/.test(k) ? (k as EquipKey) : bad("Ausrüstung")));
  return { cls, ausruestung: list };
}

export const FRISTEN = [1, 12, 24, 72] as const;

export interface NeuePartieEingabe {
  stufe: Difficulty;
  frist: (typeof FRISTEN)[number];
  rolle: "jaeger" | "gejagter" | "zufall";
  schauplatz: TheaterKey | "zufall";
  gegner: string | null;
}

export function parseNeuePartie(raw: unknown): NeuePartieEingabe {
  if (!raw || typeof raw !== "object") return bad("Partie");
  const o = raw as Record<string, unknown>;
  const frist = o.frist === undefined ? 24 : (o.frist as number);
  if (!FRISTEN.includes(frist as (typeof FRISTEN)[number])) bad("Frist");
  const gegner = o.gegner === undefined || o.gegner === null || o.gegner === "" ? null : typeof o.gegner === "string" && o.gegner.length <= 40 ? o.gegner : bad("Gegner");
  return {
    stufe: oneOf(o.stufe ?? "normal", ["leicht", "normal", "schwer"] as const, "Stufe"),
    frist: frist as (typeof FRISTEN)[number],
    rolle: oneOf(o.rolle ?? "zufall", ["jaeger", "gejagter", "zufall"] as const, "Rolle"),
    schauplatz: oneOf(o.schauplatz ?? "zufall", [...PARTIE.schauplaetze, "zufall"] as const, "Schauplatz"),
    gegner,
  };
}
