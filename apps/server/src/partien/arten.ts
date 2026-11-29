// Partie-Arten (VORLAGE-MEHRSPIELER 3–5): Jäger gegen Gejagten („jagd“), U-Boot gegen U-Jäger („ujagd“), Gemeinsam
// gegen die KI („gemeinsam“). Hier liegt alles, was je Art verschieden ist und doch überall gebraucht wird: Rollen,
// Stand anlegen, Phase/Zug/Schritt, Ergebnis je Rolle, Aufgabe, Abbruch, Nachrechnen.
import type { GemeinsamRolle, GemeinsamStand, PartieArt, PartieStand, Rolle } from "../core.ts";
import {
  RULES,
  abbrechen,
  abbrechenGemeinsam,
  aufgeben,
  aufgebenGemeinsam,
  gemeinsamWertung,
  gleicherVerlauf,
  gleicherVerlaufGemeinsam,
  istGemeinsam,
  nachrechnen,
  nachrechnenGemeinsam,
  neueGemeinsam,
  neuePartie,
  partieWertung,
} from "../core.ts";

export type Stand = PartieStand | GemeinsamStand;
export const ARTEN: readonly PartieArt[] = ["jagd", "ujagd", "gemeinsam"];

export interface MatchConfig {
  art?: PartieArt; // fehlt (0.7): jagd
  stufe: "leicht" | "normal" | "schwer";
  schauplatz: string;
  mission: string;
}

export function artOf(kind: string): PartieArt {
  return kind === "ujagd" || kind === "gemeinsam" ? kind : "jagd";
}

export const ART_NAME: Record<PartieArt, string> = { jagd: "Jäger gegen Gejagten", ujagd: "U-Boot gegen U-Jäger", gemeinsam: "Gemeinsam gegen die KI" };
export const ROLLEN_NAME: Record<Rolle, string> = { jaeger: "Jäger", gejagter: "Gejagter", geleitschutz: "Geleitschutz", partner: "Partner" };

/** Beide Rollen einer Art (erste = die, die in der Aufstellung bzw. Schiffswahl zuerst dran ist). */
export function rollenDer(art: PartieArt): [Rolle, Rolle] {
  return art === "gemeinsam" ? ["geleitschutz", "partner"] : ["jaeger", "gejagter"];
}

export function andereRolle(art: PartieArt, r: Rolle): Rolle {
  const [a, b] = rollenDer(art);
  return r === a ? b : a;
}

export function neuerStand(kind: string, seed: string, cfg: MatchConfig): Stand {
  const art = artOf(kind);
  const schauplatz = cfg.schauplatz as PartieStand["optionen"]["schauplatz"];
  if (art === "gemeinsam") return neueGemeinsam({ seed, stufe: cfg.stufe, schauplatz, mission: cfg.mission as GemeinsamStand["optionen"]["mission"] }, RULES);
  return neuePartie({ seed, stufe: cfg.stufe, schauplatz, art, ...(art === "ujagd" ? { mission: cfg.mission as PartieStand["optionen"]["mission"] } : {}) }, RULES);
}

export function phaseOf(p: Stand): string {
  return p.phase;
}

/** Aktuelle Zugnummer (0 vor dem ersten Zug). */
export function zugOf(p: Stand): number {
  if (istGemeinsam(p)) return p.phase === "laufend" || p.phase === "beendet" ? p.zug : 0;
  return p.phase === "laufend" || p.phase === "beendet" ? p.spiel.turn : 0;
}

/** Schritt einer Partie: Aufstellung −2, Schiffswahl −1, sonst die Zugnummer. Dient Fristen und Erinnerungen. */
export function stepOf(p: Stand): number {
  return p.phase === "aufstellung" ? -2 : p.phase === "ausruestung" ? -1 : istGemeinsam(p) ? p.zug : p.spiel.turn;
}

export interface Ergebnis {
  gewertet: boolean;
  sieger: Rolle | null; // jagd/ujagd: siegende Rolle; gemeinsam: null (beide gleich)
  grund: string | null;
  je: Partial<Record<Rolle, { result: "sieg" | "niederlage" | "ohne"; score: number | null }>>;
}

/** Ergebnis und Punkte je Rolle (gemeinsam: beide dieselbe gemeinsame Wertung; Aufgebender 0). */
export function ergebnis(p: Stand): Ergebnis {
  if (istGemeinsam(p)) {
    const w = gemeinsamWertung(p, RULES);
    const je: Ergebnis["je"] = {};
    for (const r of ["geleitschutz", "partner"] as GemeinsamRolle[]) {
      if (!w.gewertet) je[r] = { result: "ohne", score: null };
      else if (p.ende?.aufgegeben) je[r] = { result: "niederlage", score: p.ende.aufgegeben === r ? 0 : Math.round(w.fahrten[r].summe * w.faktor) };
      else je[r] = { result: w.sieg ? "sieg" : "niederlage", score: w.summe };
    }
    return { gewertet: w.gewertet, sieger: null, grund: p.ende?.grund ?? null, je };
  }
  const w = partieWertung(p, RULES);
  const je: Ergebnis["je"] = {};
  for (const r of ["jaeger", "gejagter"] as Rolle[]) je[r] = !w.gewertet ? { result: "ohne", score: null } : { result: w.sieger === r ? "sieg" : "niederlage", score: r === "jaeger" ? w.jaeger.summe : w.gejagter.summe };
  return { gewertet: w.gewertet, sieger: p.ende?.sieger ?? null, grund: p.ende?.grund ?? null, je };
}

export function aufgebenStand(p: Stand, r: Rolle): Stand {
  return istGemeinsam(p) ? aufgebenGemeinsam(p, r as GemeinsamRolle) : aufgeben(p, r);
}

export function abbrechenStand(p: Stand, grund: "abbruch" | "regeln" = "abbruch"): Stand {
  return istGemeinsam(p) ? abbrechenGemeinsam(p, grund) : abbrechen(p, grund);
}

/** Regelversion: unter den aktuellen Regeln nachrechnen; gleich = läuft weiter. */
export function nachrechnenStand(p: Stand): { q: Stand; gleich: boolean } {
  if (istGemeinsam(p)) {
    const q = nachrechnenGemeinsam(p, RULES);
    return { q, gleich: gleicherVerlaufGemeinsam(p, q) };
  }
  const q = nachrechnen(p, RULES);
  return { q, gleich: gleicherVerlauf(p, q) };
}
