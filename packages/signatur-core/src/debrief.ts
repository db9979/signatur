// Nachbesprechung (Vorlage 10, einfache Fassung für Stufe 1): Kontakte je Zug mit Ursache und Wahrscheinlichkeit,
// Kettenverlauf, welche Signatur verraten hat, Wertung und Rang.
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import type { AttackRecord, ContactRecord, GameState, SigKey, Status } from "./types.ts";

export type Rank = "Schatten" | "Lotse" | "Kommandant" | "Entdeckt" | "Versenkt";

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
}

const TITLES: Record<Status, string> = {
  durchbruch: "Durchbruch geschafft",
  versenkt: "Versenkt",
  zeit: "Zeit abgelaufen",
  laufend: "Fahrt läuft",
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
    score.push({ label: `${R.turns - turnsUsed} Züge übrig`, points: (R.turns - turnsUsed) * R.score.perTurnLeft });
  }
  if (s.status !== "versenkt") score.push({ label: `Rumpf ${s.ship.hull}`, points: s.ship.hull * R.score.perHull });
  score.push({ label: `${quiet} Züge mit Kette 0`, points: quiet * R.score.perQuietTurn });
  if (s.ship.defenseUsed) score.push({ label: `${s.ship.defenseUsed} Abwehrmittel`, points: -s.ship.defenseUsed * R.score.perDefense });
  const total = score.reduce((a, b) => a + b.points, 0);

  const chains: ChainSeries[] = s.sides.map((side) => {
    const values = s.log.map((t) => t.chains[side.id] ?? 0);
    const max = Math.max(0, ...values);
    return { sideId: side.id, label: side.id === "kueste" ? "Küste" : `U-Boot ${side.id.split("-")[1]}`, values, max, maxTurn: values.indexOf(max) + 1 };
  });
  const maxChain = Math.max(0, ...chains.map((c) => c.max));

  const hits = s.log.flatMap((t) => t.contacts.filter((c) => c.hit));
  const counts = new Map<SigKey, number>();
  for (const c of hits) counts.set(c.sig, (counts.get(c.sig) ?? 0) + 1);
  const sigShares = [...counts.entries()]
    .map(([sig, count]) => ({ sig, count, share: count / hits.length }))
    .sort((a, b) => b.count - a.count);

  let rank: Rank;
  if (s.status === "versenkt") rank = "Versenkt";
  else if (!reached) rank = "Entdeckt";
  else if (maxChain <= 1) rank = "Schatten";
  else if (s.ship.hits === 0 && s.log.every((t) => t.attacks.length === 0)) rank = "Lotse";
  else rank = "Kommandant";

  return {
    status: s.status,
    title: TITLES[s.status],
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
  };
}

/** Kurzer Text zum Teilen. */
export function shareText(s: GameState, d: Debrief): string {
  return `Signatur · Durchbruch · ${d.title} · ${d.turnsUsed} Züge · ${s.ship.hits} Treffer · Kette max. ${d.maxChain} · ${d.total} Punkte (${d.rank})`;
}
