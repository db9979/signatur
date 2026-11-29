// Lebendige Marken: welche Einheit gerade sichtbar „arbeitet“ – nur aus dem, was der Spieler weiß (Peilungen und
// strukturierte Meldungen des letzten Zugs, eigene Sichtungen, der bekannte Satellitenplan). Die wahre Lage
// (threats, sides, log.contacts) wird während der Fahrt nie gelesen. Für die Nachbesprechung gibt es eine eigene
// Funktion, die alles zeigen darf.
import type { GameState, Mark, ThreatType, ThreatVariant, TurnView, UnitKey } from "../core.ts";
import { PEIL_QUELLE, THREAT_NAMES, VARIANT_NAMES, bearing } from "../core.ts";

/** Art der Vignette: Radar tastet, Aktivsonar, Feuer, Fahrt (Bugwelle), Flug, Überflug, Dünung, Zielen (Feuerleitung). */
export type Activity = "tastet" | "sonar" | "feuert" | "fahrt" | "fliegt" | "ueberflug" | "duenung" | "zielt";

/** Typische Tätigkeit einer Einheit, wenn sie sich bewegt oder ihr Sensor arbeitet. */
export function defaultActivity(kind: ThreatType, variant?: ThreatVariant): Activity | null {
  const k: UnitKey = variant ?? kind;
  switch (k) {
    case "kuestenradar":
      return "tastet";
    case "aufklaerer":
    case "ujagdheli":
      return "fliegt";
    case "satellit":
      return "ueberflug";
    case "schnellboot":
    case "ujagdfregatte":
    case "zerstoerer":
    case "geleitzug":
      return "fahrt";
    case "fischer":
    case "handel":
      return "duenung";
    case "uboot":
      return "sonar";
    default:
      return null;
  }
}

function unitName(m: Pick<Mark, "kind" | "variant">): string {
  return m.variant ? VARIANT_NAMES[m.variant] : THREAT_NAMES[m.kind];
}

function angleDiff(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

const MAX_DEG = 30;

/** Vorrang, wenn mehrere Hinweise auf dieselbe Marke zeigen: Feuer vor Zielen vor Aktivsonar vor Bewegung. */
const RANK: Record<Activity, number> = { feuert: 5, zielt: 4, sonar: 3, tastet: 2, ueberflug: 2, fahrt: 1, fliegt: 1, duenung: 1 };

/** Peilungsbeschriftung → passende Marken (ESM, Feuerleitung). Verglichen wird nur mit PEIL_QUELLE aus dem Kern. */
function bearingMatch(label: string, m: Mark): Activity | null {
  if (label === PEIL_QUELLE.radar) return m.kind === "kuestenradar" && !m.variant ? "tastet" : null;
  if (label === PEIL_QUELLE.seefernaufklaerer) return m.kind === "aufklaerer" && !m.variant ? "fliegt" : null;
  if (label === PEIL_QUELLE.hubschrauber) return m.variant === "ujagdheli" ? "fliegt" : null;
  if (label === PEIL_QUELLE.schnellboot) return m.kind === "schnellboot" && !m.variant ? "fahrt" : null;
  if (label === PEIL_QUELLE.feuerleitung) return (m.kind === "batterie" || (m.kind === "schnellboot" && !m.variant)) ? "zielt" : null;
  if (m.variant && label === VARIANT_NAMES[m.variant]) return defaultActivity(m.kind, m.variant);
  return null;
}

/** Bekannte Tätigkeit je Marke nach dem letzten Zug (Schlüssel: Marken-ID). */
export function knownActivity(s: Pick<GameState, "messages" | "bearings" | "log" | "turn" | "status">, marks: Mark[], passes: { turn: number }[] = []): Map<string, Activity> {
  const out = new Map<string, Activity>();
  const last = s.turn - 1;
  const set = (id: string, a: Activity) => {
    const prev = out.get(id);
    if (!prev || RANK[a] > RANK[prev]) out.set(id, a);
  };
  // 1. Eigene Sichtungen des letzten Zugs: die Einheit ist jetzt dort und in Bewegung
  for (const m of marks) {
    if (m.turn !== last || m.source === "lagebrief" || m.source === "mine" || m.source === "ziel") continue;
    const a = defaultActivity(m.kind, m.variant);
    if (a && a !== "sonar" && a !== "tastet") set(m.id, a);
  }
  // 2. Gehörtes Aktivsonar mit Ort
  for (const msg of s.messages) {
    const e = msg.event;
    if (msg.turn !== last || !e || e.art !== "aktivsonar" || !e.hex) continue;
    const m = marks.find((x) => x.pos.c === e.hex?.c && x.pos.r === e.hex?.r && x.turn === last);
    if (m) set(m.id, "sonar");
  }
  // 3. Peilungen des letzten Zugs: nächstliegende passende Marke innerhalb von 30°
  for (const b of s.bearings) {
    if (b.turn !== last) continue;
    let best: { id: string; a: Activity; d: number } | null = null;
    for (const m of marks) {
      const a = bearingMatch(b.label, m);
      if (!a || (m.pos.c === b.from.c && m.pos.r === b.from.r)) continue;
      const d = angleDiff(bearing(b.from, m.pos), b.bearing);
      if (d <= MAX_DEG && (!best || d < best.d)) best = { id: m.id, a, d };
    }
    if (best) set(best.id, best.a);
  }
  // 4. Anflug oder Torpedo mit gemeldeter Quelle und Peilung: diese Marke feuert
  const from = s.log[s.log.length - 1]?.to;
  for (const msg of s.messages) {
    const e = msg.event;
    if (msg.turn !== last || !e || (e.art !== "anflug" && e.art !== "torpedo") || e.peilung === undefined || !from) continue;
    let best: { id: string; d: number } | null = null;
    for (const m of marks) {
      if (e.quelle && unitName(m) !== e.quelle) continue;
      if (m.pos.c === from.c && m.pos.r === from.r) continue;
      const d = angleDiff(bearing(from, m.pos), e.peilung);
      if (d <= MAX_DEG && (!best || d < best.d)) best = { id: m.id, d };
    }
    if (best) set(best.id, "feuert");
  }
  // 5. Satellit: Überflug im laufenden Zug steht im Lagebrief
  if (s.status === "laufend" && passes.some((p) => p.turn === s.turn)) {
    for (const m of marks) if (m.variant === "satellit") set(m.id, "ueberflug");
  }
  return out;
}

/** Nachbesprechung: Tätigkeit jeder Bedrohung (Schlüssel: Bedrohungs-ID). Im Gesamtbild arbeitet jede lebende
 *  Einheit; in der Gegnersicht eines Zugs feuern Angreifer, Aktivsonar pingt, Sensoren mit Wurf tasten. */
export function truthActivity(s: Pick<GameState, "threats" | "log">, view?: TurnView): Map<string, Activity> {
  const out = new Map<string, Activity>();
  const enemy = view ? s.log[view.turn - 1]?.enemy : undefined;
  for (const t of s.threats) {
    const alive = view ? (view.alive[t.id] ?? t.alive) : t.alive;
    if (!alive) continue;
    let a = defaultActivity(t.type, t.variant);
    if (view) {
      const rolled = view.contacts.some((c) => c.threatId === t.id);
      if (view.attacks.some((x) => x.by === t.id)) a = "feuert";
      else if (enemy?.activeSonar.includes(t.id)) a = "sonar";
      else if (t.type === "kuestenradar" && !rolled) a = null;
      else if (a === "sonar" && !rolled) a = null;
    }
    if (a) out.set(t.id, a);
  }
  return out;
}
