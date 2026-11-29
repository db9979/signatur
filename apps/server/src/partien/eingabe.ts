// Eingaben der Partien prüfen (Grenze zum Netz): Form, Typen, Größen. Die Spielregeln prüft danach der Kern
// (validateOrders, checkAufstellung, checkJaegerBefehle).
import type { Aufstellung, Difficulty, EquipKey, Hex, JaegerBefehle, MissionKey, NachrichtVorlage, Orders, PartieArt, Rolle, ShipClass, TheaterKey } from "../core.ts";
import { JAGD_MITTEL, NACHRICHT_VORLAGEN, PARTIE, RICHTUNGEN, SCHEIN_VORLAGEN, partieAuswahl } from "../core.ts";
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

/** Was ein Schiffsbefehl enthalten darf: U-Boot-Befehle (Tiefe, Schnorcheln, Torpedo, Minen) nur auf dem U-Boot,
 *  Datenlink nur in „Gemeinsam“. */
export interface OrdersErlaubt {
  uboot?: boolean;
  datenlink?: boolean;
}

/** Befehle eines Schiffs (Gejagter, Partner). */
export function parseOrders(raw: unknown, erlaubt: OrdersErlaubt = {}): Orders {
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
  // Eigene Waffen (REGELN 21): Luftabwehr, Seezielflugkörper, U-Jagd; Minen legen nur das U-Boot.
  if (o.waffe !== undefined && o.waffe !== null) {
    if (typeof o.waffe !== "object" || Array.isArray(o.waffe)) bad("Waffe");
    const w = o.waffe as Record<string, unknown>;
    out.waffe = { art: oneOf(w.art, erlaubt.uboot ? (["mine"] as const) : (["fla", "seeziel", "ujagd"] as const), "Waffe"), ziel: target(w.ziel, "Waffenziel") };
  }
  if (erlaubt.uboot) {
    if (o.depth !== undefined) out.depth = oneOf(o.depth, ["aufgetaucht", "sehrohr", "tief"] as const, "Tiefe");
    if (o.snorkel !== undefined) out.snorkel = bool(o.snorkel, "Schnorcheln");
    if (o.torpedoTarget !== undefined) out.torpedoTarget = target(o.torpedoTarget, "Torpedoziel");
  } else if (o.depth !== undefined || o.snorkel !== undefined || (o.torpedoTarget !== undefined && o.torpedoTarget !== null)) bad("U-Boot-Befehle (nur U-Boot)");
  if (o.datenlink !== undefined) {
    if (!erlaubt.datenlink && o.datenlink !== false) bad("Datenlink (nur gemeinsam)");
    if (erlaubt.datenlink) out.datenlink = bool(o.datenlink, "Datenlink");
  }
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
  const out: JaegerBefehle = { bewegen: hexMap(b.bewegen, "Bewegung"), kurs: hexMap(b.kurs, "Kurs"), schweigen: ids(b.schweigen, "Schweigen"), feuer: ids(b.feuer, "Feuerbefehl"), schein };
  if (b.aktiv !== undefined) out.aktiv = ids(b.aktiv, "Aktives Sonar");
  if (b.bojen !== undefined) out.bojen = hexMap(b.bojen, "Bojenfeld");
  return out;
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
  const cls = oneOf(o.cls, ["korvette", "fregatte", "uboot"] as const, "Schiff");
  if (!Array.isArray(o.ausruestung) || o.ausruestung.length > 12) return bad("Ausrüstung");
  const list = o.ausruestung.map((k) => (typeof k === "string" && /^[a-zA-Z]{2,20}$/.test(k) ? (k as EquipKey) : bad("Ausrüstung")));
  return { cls, ausruestung: list };
}

export const FRISTEN = [1, 12, 24, 72] as const;

export interface NeuePartieEingabe {
  art: PartieArt;
  stufe: Difficulty;
  frist: (typeof FRISTEN)[number];
  rolle: Rolle | "zufall";
  schauplatz: TheaterKey | "zufall";
  mission: MissionKey | "geleit" | "durchbruch2" | null; // ujagd: durchbruch/lauschposten (offen: sperrlinie); gemeinsam: geleit/durchbruch2
  gegner: string | null;
}

/** Schauplätze und Missionen je Art (für die Eingabe; „zufall“ wählt der Server). */
export function auswahlDer(art: PartieArt): { schauplaetze: TheaterKey[]; missionen: string[]; rollen: Rolle[] } {
  if (art === "gemeinsam") return { schauplaetze: [...PARTIE.gemeinsam.schauplaetze], missionen: ["geleit", "durchbruch2"], rollen: ["geleitschutz", "partner"] };
  const w = partieAuswahl(art);
  return { schauplaetze: w.schauplaetze, missionen: art === "ujagd" ? [...PARTIE.ujagd.missionen, ...PARTIE.ujagd.missionenOffen] : w.missionen, rollen: ["jaeger", "gejagter"] };
}

export function parseNeuePartie(raw: unknown): NeuePartieEingabe {
  if (!raw || typeof raw !== "object") return bad("Partie");
  const o = raw as Record<string, unknown>;
  const frist = o.frist === undefined ? 24 : (o.frist as number);
  if (!FRISTEN.includes(frist as (typeof FRISTEN)[number])) bad("Frist");
  const gegner = o.gegner === undefined || o.gegner === null || o.gegner === "" ? null : typeof o.gegner === "string" && o.gegner.length <= 40 ? o.gegner : bad("Gegner");
  const art = oneOf(o.art ?? "jagd", ["jagd", "ujagd", "gemeinsam"] as const, "Partie-Art");
  const w = auswahlDer(art);
  const schauplatz = oneOf(o.schauplatz ?? "zufall", [...w.schauplaetze, "zufall"] as const, "Schauplatz");
  let mission: NeuePartieEingabe["mission"] = null;
  if (art === "gemeinsam") mission = oneOf(o.mission ?? "geleit", ["geleit", "durchbruch2"] as const, "Mission");
  else if (art === "ujagd") {
    mission = schauplatz === "offen" ? "sperrlinie" : oneOf(o.mission ?? "durchbruch", PARTIE.ujagd.missionen, "Mission");
    if (schauplatz === "zufall" && mission !== "durchbruch") bad("Mission (Lauschposten nur mit festem Küstenschauplatz)");
  }
  return {
    art,
    stufe: oneOf(o.stufe ?? "normal", ["leicht", "normal", "schwer"] as const, "Stufe"),
    frist: frist as (typeof FRISTEN)[number],
    rolle: oneOf(o.rolle ?? "zufall", [...w.rollen, "zufall"] as const, "Rolle"),
    schauplatz,
    mission,
    gegner,
  };
}

/** Befehl in „Gemeinsam“: Schiffsbefehle und (nur Geleitschutz) Fla-Schirm. */
export function parseGemeinsam(raw: unknown, uboot: boolean): { orders: Orders; schirm?: boolean } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("Befehle");
  const o = raw as Record<string, unknown>;
  const orders = parseOrders(o.orders, { uboot, datenlink: true });
  return o.schirm === undefined ? { orders } : { orders, schirm: bool(o.schirm, "Fla-Schirm") };
}

/** Nachricht an den Partner: Vorlage (mit Peilung) oder Freitext (wird gefiltert und gekürzt). */
export function parseNachricht(raw: unknown): { vorlage: NachrichtVorlage | null; peilung: number | null; text: string | null } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("Nachricht");
  const o = raw as Record<string, unknown>;
  if (o.vorlage !== undefined && o.vorlage !== null) {
    const vorlage = oneOf(o.vorlage, Object.keys(NACHRICHT_VORLAGEN) as NachrichtVorlage[], "Vorlage");
    const p = o.peilung;
    if (p !== undefined && p !== null && (typeof p !== "number" || !Number.isInteger(p) || p < 0 || p > 359)) bad("Peilung");
    return { vorlage, peilung: typeof p === "number" ? p : null, text: null };
  }
  if (typeof o.text !== "string" || o.text.length > 1000) return bad("Text");
  return { vorlage: null, peilung: null, text: o.text };
}
