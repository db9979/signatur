// Prüfmodus für Entwicklung und Tests: ?karte=13x17 erzeugt eine künstlich größere Karte, um Darstellung, Zoom und
// Leistung zu prüfen, bevor der Kern Schauplätze mit anderer Größe liefert. Ohne Parameter: null (normale Regeln).
import type { Rules } from "./core.ts";
import { RULES } from "./core.ts";

export function probeRules(): Rules | null {
  if (typeof location === "undefined") return null;
  const m = /^(\d{1,2})x(\d{1,2})$/.exec(new URLSearchParams(location.search).get("karte") ?? "");
  if (!m) return null;
  const cols = Math.min(19, Math.max(7, Number(m[1])));
  const rows = Math.min(23, Math.max(9, Number(m[2])));
  return { ...RULES, map: { ...RULES.map, cols, rows, minPath: rows + 2, maxPath: rows + 8 } };
}
