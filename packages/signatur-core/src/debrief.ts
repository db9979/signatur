// Nachbesprechung (Vorlage 10): Kontakte je Zug mit Ursache und Wahrscheinlichkeit, Kettenverlauf, welche Signatur
// verraten hat, Wertung und Rang; dazu Zug für Zug aus Gegnersicht (Stufe 2) und die wahre Lage samt Lagebrief-Fehlern.
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import type { Hex } from "./hex.ts";
import { missionName, missionOf, turnsOf } from "./mission.ts";
import { threatName } from "./units.ts";
import { sideGoalResults, type SideGoalResult } from "./events.ts";
import { waffenEinsaetze, type WaffenEinsatz } from "./lessons-waffen.ts";
import type { AttackRecord, BriefError, Ereignis, ContactRecord, Env, EnvPhase, GameState, MineRecord, SideView, SigKey, Status, Threat } from "./types.ts";

export type Rank = "Schatten" | "Lotse" | "Kommandant" | "Entdeckt" | "Zu spät" | "Versenkt"; // „Zu spät“: 0.6.0, Zeit abgelaufen

/** 0.6.0: was das Schiff versenkt hat (letzter Treffer). kette: Kettenstand dieser Seite in dem Zug (Minen: 0). */
export interface SunkBy {
  quelle: string; // z. B. „Flugkörperbatterie“, „Minenfeld“
  art: AttackRecord["kind"];
  zug: number;
  kette: number;
  threatId: string;
}

/** Was hat das Schiff versenkt? (null, wenn nicht gesunken) */
export function sunkBy(s: GameState): SunkBy | null {
  if (s.status !== "versenkt") return null;
  for (let i = s.log.length - 1; i >= 0; i--) {
    const t = s.log[i] as GameState["log"][number];
    const a = [...t.attacks].reverse().find((x) => x.by !== "spieler" && x.hits > 0 && x.target !== "versorger");
    if (!a) continue;
    const th = s.threats.find((x) => x.id === a.by);
    const side = th?.side ?? "kueste";
    return { quelle: th ? threatName(th) : a.kind === "mine" ? "Minenfeld" : "unbekannt", art: a.kind, zug: t.turn, kette: side === "minen" ? 0 : (t.chains[side] ?? 0), threatId: a.by };
  }
  return null;
}

export interface ChainSeries {
  sideId: string;
  label: string;
  values: number[]; // Stand nach jedem Zug
  max: number;
  maxTurn: number;
}

export interface Debrief {
  status: Status;
  title: string;
  turnsUsed: number;
  score: { label: string; points: number }[];
  total: number;
  rank: Rank;
  contactsByTurn: { turn: number; contacts: ContactRecord[] }[];
  chains: ChainSeries[];
  sigShares: { sig: SigKey; count: number; share: number }[];
  betrayedBy: SigKey | null;
  attacks: AttackRecord[];
  quietTurns: number;
  maxChain: number;
  timeline: TurnView[];
  truth: TruthEntry[];
  phantoms: BriefError[];
  envPlan: EnvPhase[];
  mines: MineRecord[];
  versenktDurch?: SunkBy; // 0.6.0: nur bei Status „versenkt“
  sideGoals?: SideGoalResult[]; // 0.6.0: Nebenziele und Notrufe (ok = Bonus erhalten)
  events?: Ereignis[]; // 0.6.0: alle Ereignisse der Fahrt (Nachbesprechung darf alles zeigen)
  waffen?: WaffenEinsatz[]; // 0.7: eigene Waffeneinsätze mit Folgen (fehlt ohne Einsatz)
}

/** Ein Zug aus Gegnersicht: was die Sensoren gewürfelt haben, was gemeldet wurde und was jede Seite zu wissen glaubte. */
export interface TurnView {
  turn: number;
  from: Hex;
  to: Hex;
  env: Env;
  contacts: ContactRecord[];
  reports: { threatId: string; pos: Hex; falseReport: boolean }[];
  sides: { sideId: string; label: string; chain: number; view: SideView | null }[];
  betrayed: SigKey[];
  attacks: AttackRecord[];
  mines: MineRecord[];
  threatPos: Record<string, Hex>;
  alive: Record<string, boolean>;
}

/** Wahre Lage einer Bedrohung und ob der Lagebrief sie genannt hat. */
export interface TruthEntry {
  threat: Threat;
  inBrief: boolean;
  contacts: number; // erfolgreiche Kontakte über die ganze Fahrt
}

export function sideLabel(id: string): string {
  if (id === "minen") return "Minen";
  return id === "kueste" ? "Küste" : `U-Boot ${id.split("-")[1] ?? ""}`.trim();
}

const TITLES: Record<Status, string> = {
  durchbruch: "Durchbruch geschafft",
  versenkt: "Versenkt",
  zeit: "Zeit abgelaufen",
  laufend: "Fahrt läuft",
  verloren: "Versorger verloren",
};

export function quietTurns(s: GameState): number {
  return s.log.filter((t) => Object.values(t.chains).every((c) => c === 0)).length;
}

export function buildDebrief(s: GameState, R: Rules = RULES): Debrief {
  const turnsUsed = s.log.length;
  const reached = s.status === "durchbruch";
  const quiet = quietTurns(s);
  const score: { label: string; points: number }[] = [];
  if (reached) {
    score.push({ label: "Ziel erreicht", points: R.score.goal });
    const n = turnsOf(s, R);
    score.push({ label: `${n - turnsUsed} ${n - turnsUsed === 1 ? "Zug" : "Züge"} übrig`, points: (n - turnsUsed) * R.score.perTurnLeft });
  }
  if (s.status !== "versenkt") score.push({ label: `Rumpf ${s.ship.hull}`, points: s.ship.hull * R.score.perHull });
  score.push({ label: `${quiet} ${quiet === 1 ? "Zug" : "Züge"} mit Kette 0`, points: quiet * R.score.perQuietTurn });
  if (s.ship.defenseUsed) score.push({ label: `${s.ship.defenseUsed} Abwehrmittel`, points: -s.ship.defenseUsed * R.score.perDefense });
  // 0.6.0: Nebenziele und Notruf (zählen nicht zum Erfolg, nur zu den Punkten; nicht, wenn gesunken)
  const side = sideGoalResults(s, R);
  if (s.status !== "versenkt")
    for (const g of side.filter((x) => x.ok)) score.push({ label: g.art === "notruf" ? `Seemannschaft: ${g.titel}` : `Nebenziel: ${g.titel}`, points: g.bonus });
  const total = score.reduce((a, b) => a + b.points, 0);

  const chains: ChainSeries[] = s.sides.map((side) => {
    const values = s.log.map((t) => t.chains[side.id] ?? 0);
    const max = Math.max(0, ...values);
    return { sideId: side.id, label: sideLabel(side.id), values, max, maxTurn: values.indexOf(max) + 1 };
  });
  const maxChain = Math.max(0, ...chains.map((c) => c.max));

  const hits = s.log.flatMap((t) => t.contacts.filter((c) => c.hit));
  const counts = new Map<SigKey, number>();
  for (const c of hits) counts.set(c.sig, (counts.get(c.sig) ?? 0) + 1);
  // 0.6.0: Minentreffer verraten auch – mit der Signatur, die die Mine gezündet hat
  const mineHits = s.log.flatMap((t) => t.mines.filter((m) => m.hit));
  for (const m of mineHits) counts.set(m.sig, (counts.get(m.sig) ?? 0) + 1);
  const all = hits.length + mineHits.length;
  const sigShares = [...counts.entries()]
    .map(([sig, count]) => ({ sig, count, share: count / all }))
    .sort((a, b) => b.count - a.count);

  let rank: Rank;
  if (s.status === "versenkt") rank = "Versenkt";
  else if (s.status === "zeit") rank = "Zu spät";
  else if (!reached) rank = "Entdeckt";
  else if (maxChain <= 1) rank = "Schatten";
  else if (s.ship.hits === 0 && s.log.every((t) => t.attacks.every((a) => a.by === "spieler"))) rank = "Lotse";
  else rank = "Kommandant";

  return {
    status: s.status,
    title: reached && missionOf(s) !== "durchbruch" ? `${missionName(missionOf(s), R)}: erfüllt` : TITLES[s.status],
    turnsUsed,
    score,
    total,
    rank,
    contactsByTurn: s.log.map((t) => ({ turn: t.turn, contacts: t.contacts })),
    chains,
    sigShares,
    betrayedBy: sigShares[0]?.sig ?? null,
    attacks: s.log.flatMap((t) => t.attacks),
    quietTurns: quiet,
    maxChain,
    timeline: s.log.map((t) => ({
      turn: t.turn,
      from: t.from,
      to: t.to,
      env: t.env,
      contacts: t.contacts,
      reports: t.contacts.filter((c) => c.hit && c.reported).map((c) => ({ threatId: c.threatId, pos: c.reported as Hex, falseReport: !!c.falseReport })),
      sides: s.sides.map((side) => ({ sideId: side.id, label: sideLabel(side.id), chain: t.chains[side.id] ?? 0, view: t.views[side.id] ?? null })),
      betrayed: [...new Set(t.contacts.filter((c) => c.hit).map((c) => c.sig))],
      attacks: t.attacks,
      mines: t.mines,
      threatPos: t.threatPos,
      alive: t.alive,
    })),
    truth: s.threats.map((t) => ({
      threat: t,
      inBrief: !s.briefErrors.some((e) => e.kind === "fehlt" && e.threatId === t.id),
      contacts: hits.filter((c) => c.threatId === t.id).length,
    })),
    phantoms: s.briefErrors.filter((e) => e.kind === "zuviel"),
    envPlan: s.envPlan,
    mines: s.log.flatMap((t) => t.mines),
    ...(s.status === "versenkt" && sunkBy(s) ? { versenktDurch: sunkBy(s) as SunkBy } : {}),
    ...(s.ereignisse ? { sideGoals: side, events: s.ereignisse } : {}),
    ...(s.log.some((t) => t.waffen?.length) ? { waffen: waffenEinsaetze(s) } : {}),
  };
}

/** Kurzer Text zum Teilen. */
export function shareText(s: GameState, d: Debrief, R: Rules = RULES): string {
  return `Signatur · ${missionName(missionOf(s), R)} · ${d.title} · ${d.turnsUsed} ${d.turnsUsed === 1 ? "Zug" : "Züge"} · ${s.ship.hits} Treffer · Kette max. ${d.maxChain} · ${d.total} Punkte (${d.rank})`;
}
