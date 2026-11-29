// Werft-Vorschau: was der Kapitän vor der nächsten Fahrt aus Mission und Schiffsart weiß (nur Spielerwissen aus dem
// Auftrag, nie die wahren Gegner der Karte) und welche Ausrüstung oder Nachladung sich dafür anbietet.
import type { EquipKey, MissionKey, ShipClass, YardWaffe } from "../../core.ts";

export interface Empfehlung {
  /** Was nach dem Auftrag zu erwarten ist. */
  erwartet: string;
  /** Empfohlene Ausrüstung (Werft: einbauen) oder Nachladung (`laden`: Fla-FK, Täuschkörper, Torpedos …). */
  items: { label: string; equip?: EquipKey }[];
}

const SCHIFF: Record<MissionKey, Empfehlung> = {
  durchbruch: { erwartet: "Küstensensoren und Angriffe aus der Luft auf dem Weg durch", items: [{ label: "Täuschkörper" }, { label: "Radarabsorbierende Beschichtung", equip: "ram" }] },
  lauschposten: { erwartet: "lange Fahrt und stilles Liegen am Lauschposten", items: [{ label: "Schwingungsentkoppelte Maschinen", equip: "entkopplung" }, { label: "Abgaskühlung", equip: "abgas" }] },
  geleit: { erwartet: "Angriffe auf den Versorger, vor allem aus der Luft", items: [{ label: "Fla-FK" }, { label: "Täuschkörper" }, { label: "Zusätzliche Flugabwehr-FK", equip: "flaPlus" }] },
  minenluecke: { erwartet: "Minensperre mit einer schmalen Lücke", items: [{ label: "Entmagnetisierungsanlage", equip: "entmag" }, { label: "Minenmeidesonar", equip: "minensonar" }] },
  abfangen: { erwartet: "Geleitzug mit Sicherung", items: [{ label: "Täuschkörper" }] },
  sperrlinie: { erwartet: "Wachlinie auf offener See, auch U-Boote", items: [{ label: "Schleppsonar", equip: "schleppsonar" }, { label: "Schlepptäuschkörper", equip: "schlepptk" }] },
  treffpunkt: { erwartet: "weite Anfahrt und ein festes Zeitfenster am Treffpunkt", items: [{ label: "Täuschkörper" }, { label: "Bordhubschrauber", equip: "heli" }] },
  abschuetteln: { erwartet: "ein Fühlungshalter hat dich schon beim Auslaufen", items: [{ label: "Störsender", equip: "stoer" }, { label: "Täuschkörper" }] },
};

const UBOOT: Record<MissionKey, Empfehlung> = {
  durchbruch: { erwartet: "U-Jagd mit Schiffen, Hubschraubern und Horchketten", items: [{ label: "Schallschluckende Beschichtung", equip: "ubAnechoic" }, { label: "Geräuschtäuschkörper" }] },
  lauschposten: { erwartet: "lange unten bleiben und still lauschen", items: [{ label: "Zusatzbatterie", equip: "ubBatterie" }, { label: "Schleppantenne", equip: "ubAntenne" }] },
  geleit: SCHIFF.geleit,
  minenluecke: { erwartet: "Minensperre mit einer schmalen Lücke", items: [{ label: "Entmagnetisierungsanlage", equip: "entmag" }] },
  abfangen: { erwartet: "Geleitzug mit Sicherung, Gegenangriff mit Torpedos", items: [{ label: "Torpedos" }, { label: "Geräuschtäuschkörper" }] },
  sperrlinie: { erwartet: "Wachlinie auf offener See", items: [{ label: "Schallschluckende Beschichtung", equip: "ubAnechoic" }, { label: "Schleppantenne", equip: "ubAntenne" }] },
  treffpunkt: { erwartet: "weite Anfahrt und ein festes Zeitfenster am Treffpunkt", items: [{ label: "Zusatzbatterie", equip: "ubBatterie" }, { label: "Radararmer Schnorchel", equip: "ubSchnorchel" }] },
  abschuetteln: { erwartet: "ein Fühlungshalter hat dich schon beim Auslaufen", items: [{ label: "Geräuschtäuschkörper" }, { label: "Zusatzbatterie", equip: "ubBatterie" }] },
};

export function empfehlung(mission: MissionKey, cls: ShipClass): Empfehlung {
  return (cls === "uboot" ? UBOOT : SCHIFF)[mission];
}

/** Waffen der eigenen Aktionen (REGELN 21), die sich für die Mission lohnen: Seezielflugkörper gegen Schnellboote,
 *  Zerstörer und Fühlungshalter, Leichttorpedos gegen die U-Boote der Sperrlinie, Minen des U-Boots an Engstellen.
 *  Die Werft zeigt nur, was an Bord ist, mit Vorrat jetzt/voll. */
const WAFFEN_SCHIFF: Partial<Record<MissionKey, YardWaffe[]>> = {
  durchbruch: ["seeziel"],
  abfangen: ["seeziel"],
  sperrlinie: ["ujagd", "seeziel"],
  treffpunkt: ["seeziel"],
  abschuetteln: ["seeziel"],
};
const WAFFEN_UBOOT: Partial<Record<MissionKey, YardWaffe[]>> = {
  durchbruch: ["minen"],
  abfangen: ["minen"],
  sperrlinie: ["minen"],
};

export function waffenEmpfehlung(mission: MissionKey, cls: ShipClass): YardWaffe[] {
  return (cls === "uboot" ? WAFFEN_UBOOT : WAFFEN_SCHIFF)[mission] ?? [];
}
