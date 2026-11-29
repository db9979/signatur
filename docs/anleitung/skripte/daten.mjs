// Abgeleitete Zahlen für die Anleitung, die nicht direkt in RULES stehen: Kartengröße, Zugzahl (aus echten Karten
// mit festen Startwerten gerechnet), Entdeckungsschwelle je Feld, Täuschkörper-Tabelle; dazu Zahlen des Servers
// (Partien, Fehlerberichte, Überwachung) und das Glossar aus docs/GLOSSAR.md. Läuft vor dem Bau der Anleitung
// (npm run anleitung) und schreibt src/generiert/daten.json.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { RULES, THEATER_KEYS, MISSION_KEYS, decoyChance, mapSize, missionAllowed, newGame, threshold, turnsOf } from "../../../packages/signatur-core/src/index.ts";
import { EINLADUNG_TAGE, HOECHST_PARTIEN } from "../../../apps/server/src/partien/daten.ts";
import { FRISTEN } from "../../../apps/server/src/partien/eingabe.ts";
import { FEHLER_TAGE } from "../../../apps/server/src/betrieb/fehler.ts";
import { SICHERUNG_MAX_H } from "../../../apps/server/src/betrieb/ueberwachung.ts";

const R = RULES;
const SEEDS = Number(process.env.ANLEITUNG_SEEDS ?? 12);
const out = new URL("../src/generiert/", import.meta.url);
mkdirSync(out, { recursive: true });

const felder = [];
for (const cls of ["korvette", "fregatte", "uboot"]) {
  for (const theater of THEATER_KEYS) {
    for (const mission of MISSION_KEYS) {
      if (!missionAllowed(cls, theater, mission, R)) continue;
      const size = mapSize(theater, mission, cls, R);
      const turns = [];
      const schwelle = {};
      for (let i = 0; i < SEEDS; i++) {
        const g = newGame({ seed: `anleitung-${i}`, difficulty: "normal", shipClass: cls, mission, theater }, R);
        turns.push(turnsOf(g, R));
        if (i === 0) for (const d of ["leicht", "normal", "schwer"]) schwelle[d] = threshold({ ...g, difficulty: d }, R);
      }
      felder.push({ cls, theater, mission, cols: size.cols, rows: size.rows, minTurns: Math.min(...turns), maxTurns: Math.max(...turns), schwelle });
    }
  }
}

const taeusch = [];
for (let s = R.sig.min; s <= R.sig.max; s++) taeusch.push({ sig: s, p: decoyChance(s, R) });

/** Glossar: Abschnitte und Einträge (Begriff, Bedeutung) aus docs/GLOSSAR.md; „nicht verwenden“ und die Ausnahmen der
 *  Prüfung sind für Spieler ohne Belang. Markdown (fett, Code) wird zu reinem Text. */
function glossar() {
  const md = readFileSync(new URL("../../GLOSSAR.md", import.meta.url), "utf8");
  const plain = (t) => t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").trim();
  const out = [];
  for (const zeile of md.split("\n")) {
    if (zeile.startsWith("## Ausnahmen")) break;
    if (zeile.startsWith("## ")) out.push({ abschnitt: zeile.slice(3).trim(), eintraege: [] });
    else if (zeile.startsWith("|") && out.length) {
      const sp = zeile.split("|").map((x) => x.trim());
      if (sp.length < 5 || /^-+$/.test(sp[1]) || sp[1].startsWith("Begriff")) continue;
      // Mehrzahl gleich der Einzahl weglassen; Schreibregeln für Texte („beim ersten Auftreten“, „Kurzform nur …“) auch
      const begriff = plain(sp[1]).replace(/^(\S+) \(\1\)/u, "$1");
      const bedeutung = plain(sp[2])
        .replace(/\s*(In Einführungen beim|Beim) ersten Auftreten[^.]*\./g, "")
        .replace(/\s*Kurzform nur .*?Anzeigen\./g, "")
        .trim();
      out[out.length - 1].eintraege.push({ begriff, bedeutung });
    }
  }
  return out.filter((a) => a.eintraege.length);
}

const server = { hoechstPartien: HOECHST_PARTIEN, einladungTage: EINLADUNG_TAGE, fristen: [...FRISTEN], fehlerTage: FEHLER_TAGE, sicherungMaxH: SICHERUNG_MAX_H };
const daten = { erzeugt: new Date().toISOString(), seeds: SEEDS, felder, taeusch, glossar: glossar(), server };
writeFileSync(new URL("daten.json", out), JSON.stringify(daten, null, 1));
console.log(`Anleitung: ${felder.length} Felder (Schiff × Schauplatz × Mission) aus je ${SEEDS} Karten gerechnet, ${daten.glossar.reduce((n, a) => n + a.eintraege.length, 0)} Glossar-Einträge.`);
