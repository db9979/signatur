// Prüfhilfe: Schauplätze zeichnen und Weglängen zählen. Aufruf: node sim/karten.ts [schauplatz] [anzahl]
import { RULES, exitDistances, key, makeRng } from "../src/index.ts";
import { generateTheater, mapSize, pathRange, THEATER_KEYS } from "../src/theaters.ts";
import type { MissionKey, ShipClass, TheaterKey } from "../src/index.ts";

const only = process.argv[2] as TheaterKey | undefined;
const n = Number(process.argv[3] ?? "200");
const CH = { land: "#", tief: ".", flach: ",", eng: "=" } as const;
for (const th of THEATER_KEYS) {
  if (only && only !== th) continue;
  for (const [mission, cls] of [["durchbruch", "korvette"], ["durchbruch", "uboot"], ["sperrlinie", "korvette"]] as [MissionKey, ShipClass][]) {
    if (mission === "sperrlinie" && th !== "offen") continue;
    const size = mapSize(th, mission, cls, RULES);
    const lens: number[] = [];
    let drawn = false;
    for (let i = 0; i < n; i++) {
      const m = generateTheater(makeRng(`k${i}`), th, size, mission, RULES);
      lens.push(exitDistances(m).get(key(m.start)) ?? -1);
      if (!drawn && only) {
        drawn = true;
        for (let r = 0; r < m.rows; r++) console.log((r & 1 ? " " : "") + m.cells.slice(r * m.cols, (r + 1) * m.cols).map((c) => CH[c]).join(" "));
      }
    }
    const pr = pathRange(th, size, RULES);
    const inR = lens.filter((l) => l >= pr.min && l <= pr.max).length;
    console.log(`${th} ${mission}/${cls} ${size.cols}×${size.rows}: Weg Ø ${(lens.reduce((a, b) => a + b, 0) / n).toFixed(1)}, min ${Math.min(...lens)}, max ${Math.max(...lens)}, im Bereich ${pr.min}–${pr.max}: ${inR}/${n}`);
  }
}
