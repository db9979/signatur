// Mehrspieler: Sieg und Wertung beider Seiten (VORLAGE-MEHRSPIELER 3.3). Gejagter: Wertung der Fahrt wie im Solo.
// Jäger: Sieg, Treffer, frühe Kette, gesparte Aufstellungspunkte; Abzug für Salven ins Leere. Ohne Wertung bei Abbruch.
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { buildDebrief } from "./debrief.ts";
import { turnsOf } from "./mission.ts";
import { PARTIE } from "./partie-regeln.ts";
import { aufstellungsPunkte } from "./partie-aufstellung.ts";
import type { PartieStand, Rolle } from "./partie.ts";

export interface Zeile {
  label: string;
  points: number;
}

export interface PartieWertung {
  gewertet: boolean;
  sieger: Rolle | null;
  jaeger: { zeilen: Zeile[]; summe: number };
  gejagter: { zeilen: Zeile[]; summe: number };
}

export function partieWertung(p: PartieStand, R: Rules = RULES): PartieWertung {
  const leer = { zeilen: [], summe: 0 };
  if (!p.ende || p.ende.sieger === null) return { gewertet: false, sieger: null, jaeger: leer, gejagter: leer };
  const s = p.spiel;
  const W = PARTIE.wertung;
  const sum = (z: Zeile[]) => z.reduce((a, b) => a + b.points, 0);
  // Gejagter
  const gz: Zeile[] = [];
  if (p.ende.aufgegeben === "gejagter") gz.push({ label: "Aufgegeben", points: 0 });
  else if (s.log.length) gz.push(...buildDebrief(s, R).score);
  // Jäger
  const jz: Zeile[] = [];
  if (p.ende.aufgegeben === "jaeger") jz.push({ label: "Aufgegeben", points: 0 });
  else {
    if (p.ende.sieger === "jaeger") jz.push({ label: p.ende.grund === "versenkt" ? "Schiff versenkt" : p.ende.grund === "zeit" ? "Durchbruch verhindert (Zeit)" : "Gegner hat aufgegeben", points: W.sieg });
    const attacks = s.log.flatMap((t) => t.attacks).filter((a) => a.by !== "spieler" && a.kind !== "mine");
    const mines = s.log.flatMap((t) => t.attacks).filter((a) => a.kind === "mine" && (a.target ?? "schiff") === "schiff");
    const hits = attacks.reduce((n, a) => n + ((a.target ?? "schiff") === "schiff" ? a.hits : 0), 0) + mines.reduce((n, a) => n + a.hits, 0);
    if (hits) jz.push({ label: `${hits} Treffer`, points: hits * W.treffer });
    const first = s.log.find((t) => Object.entries(t.chains).some(([id, c]) => id !== "minen" && c >= 3));
    if (first) {
      const left = Math.max(0, turnsOf(s, R) - first.turn);
      jz.push({ label: `Erste Meldung in Zug ${first.turn}`, points: left * W.fruehProZug });
    }
    const spare = PARTIE.punkte[p.optionen.stufe] - aufstellungsPunkte(p.aufstellung ?? []);
    if (spare > 0) jz.push({ label: `${spare} ${spare === 1 ? "Aufstellungspunkt" : "Aufstellungspunkte"} gespart`, points: spare * W.gespart });
    const miss = attacks.filter((a) => a.detail?.fehlziel).length;
    if (miss) jz.push({ label: `${miss} ${miss === 1 ? "Salve" : "Salven"} ins Leere`, points: -miss * W.insLeere });
  }
  return { gewertet: true, sieger: p.ende.sieger, jaeger: { zeilen: jz, summe: Math.max(0, sum(jz)) }, gejagter: { zeilen: gz, summe: Math.max(0, sum(gz)) } };
}
