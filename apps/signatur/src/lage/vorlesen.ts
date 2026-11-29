// Texte für Bildschirmleser: was auf der Karte steht – nur Spielerwissen (Marken mit Peilung und Entfernung vom
// eigenen Schiff, erreichbare Felder, gewähltes Ziel).
import type { GameState, Hex, Mark } from "../core.ts";
import { bearing, dist, fmtBearing } from "../core.ts";
import { glyphName } from "../components/karte/Symbole.tsx";

export function mapText(s: GameState, marks: Mark[], reachable: number, dest: Hex | null, pathLen: number): string {
  const ship = s.ship.pos;
  const near = [...marks].sort((a, b) => dist(ship, a.pos) - dist(ship, b.pos)).slice(0, 8);
  const ms = near.map((m) => `${m.verdacht ? "Minen vermutet" : glyphName(m.kind, m.variant)}${m.source === "lagebrief" ? " (vermutet)" : ""} auf ${fmtBearing(bearing(ship, m.pos))}, ${dist(ship, m.pos)} Hex`);
  const parts = [
    `Dein Schiff, Kurs ${Math.round(s.ship.heading)} Grad.`,
    ms.length ? `Zeichen: ${ms.join("; ")}.` : "Keine Zeichen in der Nähe.",
    `${reachable} Felder erreichbar.`,
    dest ? `Ziel gewählt: ${pathLen} Hex auf ${fmtBearing(bearing(ship, dest))}.` : "Kein Ziel gewählt – das Schiff bleibt liegen.",
  ];
  return parts.join(" ");
}
