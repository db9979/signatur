// Waffen in der Nachbesprechung (REGELN 21): jeder Einsatz mit seinen Folgen (Kette, Angriffe, Treffer in diesem und
// den zwei folgenden Zügen), dazu Lehre („Dein Seezielflugkörper in Zug 6 brachte die Küste auf Zuweisen“) und Lob
// (gebrochenes Kettenglied ohne Schaden). Nur aus dem Fahrtprotokoll.
import { CHAIN_NAMES } from "./chain.ts";
import type { Lehre } from "./lessons.ts";
import type { GameState, WaffenArt, WaffenRecord } from "./types.ts";

export interface WaffenEinsatz extends WaffenRecord {
  maxKette: number; // höchster Stand der Küste in diesem und den zwei folgenden Zügen
  maxZug: number;
  angriffe: number; // gegnerische Angriffe auf das Schiff in diesem Zeitraum
  einschlaege: number; // davon Treffer auf das eigene Schiff
  folge: string; // kurzer Text für Nachbesprechung und Gegnersicht
}

const DEIN: Record<WaffenArt, string> = { fla: "Deine Luftabwehr", seeziel: "Dein Seezielflugkörper", ujagd: "Dein Leichttorpedo", mine: "Deine Mine" };

/** Alle eigenen Waffeneinsätze und Detonationen eigener Minen mit Folgen. */
export function waffenEinsaetze(s: GameState): WaffenEinsatz[] {
  const out: WaffenEinsatz[] = [];
  for (const t of s.log) {
    for (const w of t.waffen ?? []) {
      const win = s.log.filter((x) => x.turn >= w.zug && x.turn <= w.zug + 2);
      let maxKette = w.kette.nachher;
      let maxZug = w.zug;
      for (const x of win) {
        const c = x.chains[w.kette.side] ?? 0;
        if (c > maxKette) {
          maxKette = c;
          maxZug = x.turn;
        }
      }
      const enemy = win.flatMap((x) => x.attacks.filter((a) => a.by !== "spieler" && (a.target ?? "schiff") === "schiff"));
      const angriffe = enemy.length;
      const einschlaege = enemy.reduce((a, x) => a + x.hits, 0);
      const k = `Küste ${CHAIN_NAMES[w.kette.vorher]} → ${CHAIN_NAMES[maxKette]}`;
      const danach = angriffe ? `, ${angriffe} ${angriffe === 1 ? "Angriff" : "Angriffe"} bis Zug ${w.zug + 2}${einschlaege ? ` (${einschlaege} Treffer)` : " ohne Treffer"}` : "";
      const folge = w.detonation
        ? `Mine zündete unter ${w.zielName ?? "einem Schiff"}; Minenverdacht – ${k}${danach}.`
        : w.art === "mine"
          ? `Mine gelegt${s.log.some((x) => (x.waffen ?? []).some((d) => d.detonation && d.at.c === w.at.c && d.at.r === w.at.r)) ? " – sie zündete später" : ""}; ${k}${danach}.`
          : `${w.treffer ? "Treffer" : "kein Treffer"} auf ${w.zielName ?? "das Ziel"} (${Math.round(w.chance * 100)} %)${w.bruch ? `, ${w.bruch === "melden" ? "Meldung" : w.bruch === "zuweisen" ? "Feuerlösung" : "U-Boot-Kette"} gebrochen` : ""}; ${k}${danach}.`;
      out.push({ ...w, maxKette, maxZug, angriffe, einschlaege, folge });
    }
  }
  return out;
}

/** Teuerster Einsatz: die Kette stieg bis Melden oder höher, oder es folgten Treffer. */
export function waffenLehre(s: GameState): Lehre | null {
  const list = waffenEinsaetze(s).filter((w) => !w.detonation && w.art !== "mine" && ((w.maxKette >= 3 && w.maxKette > w.kette.vorher) || w.einschlaege > 0));
  const worst = list.map((w) => ({ w, n: w.maxKette - w.kette.vorher + 3 * w.einschlaege + 2 * w.angriffe })).sort((a, b) => b.n - a.n || a.w.zug - b.w.zug)[0];
  if (!worst) return null;
  const w = worst.w;
  const hilfe =
    w.art === "fla"
      ? "Luftabwehr braucht freie Abstrahlung und zeigt dich jeder Peilstation. Nur schießen, wenn der Aufklärer deine Spur trägt – und danach Haken schlagen."
      : w.art === "seeziel"
        ? "Ein Flugkörperstart leuchtet weit. Schießen lohnt, wenn das Ziel der Schütze mit Feuerlösung ist; danach still werden und Haken schlagen."
        : w.art === "ujagd"
          ? "Der Abwurf ist leiser als ein Flugkörper, verrät aber den Ort. Erst schießen, wenn das U-Boot wirklich nah ist."
          : "Minen nur dort legen, wo du nicht bleiben musst.";
  return {
    art: "waffe",
    zug: w.zug,
    text: `${DEIN[w.art]} in Zug ${w.zug} brachte die Küste auf ${CHAIN_NAMES[w.maxKette]}${w.einschlaege ? ` – danach ${w.einschlaege} Treffer auf dein Schiff` : ""}.`,
    hilfe,
    wirkung: worst.n,
    hex: w.at,
  };
}

/** Lob: ein Einsatz, der ein Glied brach (Meldung, Feuerlösung, U-Boot) oder ein Ziel traf, ohne dass Treffer folgten. */
export function waffenLob(s: GameState): Lehre | null {
  const good = waffenEinsaetze(s).filter((w) => w.einschlaege === 0 && w.treffer && (!!w.bruch || !!w.detonation || w.maxKette <= 2));
  const w = good.sort((a, b) => (b.bruch ? 1 : 0) - (a.bruch ? 1 : 0) || a.zug - b.zug)[0];
  if (!w) return null;
  const what = w.bruch === "melden" ? "– seine Meldung war gebrochen" : w.bruch === "zuweisen" ? "– die Feuerlösung war weg" : w.bruch === "uboot" ? "– seine Kette erlosch" : "– ohne dass ein Angriff folgte";
  const verb = w.detonation ? `zündete unter ${w.zielName ?? "einem Schiff"}` : w.art === "fla" ? `holte ${w.zielName ?? "den Aufklärer"} herunter` : `traf ${w.zielName ?? "das Ziel"}`;
  return { art: "waffe_gut", zug: w.zug, text: `${DEIN[w.art]} in Zug ${w.zug} ${verb} ${what}.`, hilfe: "Eine Waffe zur richtigen Zeit bricht ein Kettenglied – der Preis (Signatur, Ortung) hat sich gelohnt.", wirkung: w.bruch ? 7 : 5 };
}
