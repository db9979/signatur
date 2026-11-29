// Rückmeldung nach jedem Zug: was hat sich geändert und warum – nur aus Spielerwissen (Meldungen, Peilungen,
// Marken, eigene Befehle und eigene Schäden). Die Gründe sind Vermutungen aus der eigenen Haltung und der Karte.
import type { AttackRecord, BearingLine, Emission, Env, GameState, Mark, Message, Orders, Speed } from "../core.ts";
import { PEIL_QUELLE, RULES, angleDiff, buildDebrief, aspectFor, bearing, dist, fmtBearing, hasLos, sensorRange } from "../core.ts";
import { LINKS, knownChains } from "./wissen.ts";
import type { AttackAnim } from "./angriff.ts";
import { attacksOf, parseAttack } from "./angriff.ts";

export type Tone = "gut" | "schlecht" | "info";

export interface FeedbackLine {
  tone: Tone;
  text: string;
}

export interface Feedback {
  turn: number;
  lines: FeedbackLine[];
}

const EM_RANK: Record<Emission, number> = { still: 0, begrenzt: 1, frei: 2 };
const SP_RANK: Record<Speed, number> = { schleich: 0, marsch: 1, aeusserste: 2 };

function stageName(n: number): string {
  return n <= 0 ? "nichts" : (LINKS[n - 1] ?? "?");
}

/** Vermutlicher Ort des Sensors hinter einer Peilung: Verdachtsmarke in ±30° dieser Richtung. */
function markFor(s: GameState, from: { c: number; r: number }, deg: number | null, kinds: Mark["kind"][]): Mark | null {
  if (deg === null) return null;
  let best: Mark | null = null;
  let bestD = 31;
  for (const m of s.marks) {
    if (!kinds.includes(m.kind)) continue;
    const d = angleDiff(bearing(from, m.pos), deg);
    if (d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

interface Ctx {
  s: GameState;
  cur: Orders;
  prev: Orders | null;
  from: { c: number; r: number };
  to: { c: number; r: number };
  turn: number;
  breaks: Message[]; // eigene Eingriffe gegen die Kette in diesem Zug (Ereignis „kette“)
  env: Env;
  prevEnv: Env | null;
}

/** Gründe, warum ein gegnerischer Sensor dich besser (better = false) oder schlechter (true) verfolgt. */
function signatureReasons(c: Ctx, better: boolean, deg: number | null): string[] {
  const out: string[] = [];
  const { cur, prev } = c;
  if (better) {
    for (const m of c.breaks) {
      if (m.event?.quelle === "Störsender") out.push("Störsender wirkt");
      else if (/^Haken/.test(m.text)) out.push("Haken geschlagen");
      else if (/^Feuerlösung/.test(m.text)) out.push("still und Kurswechsel");
    }
    if (prev && EM_RANK[cur.emission] < EM_RANK[prev.emission]) out.push(cur.emission === "still" ? "seit du still bist" : "seit du die Abstrahlung begrenzt");
    if (prev && SP_RANK[cur.speed] < SP_RANK[prev.speed]) out.push("seit du langsamer fährst");
    if (deg !== null && cur.refBearing !== null && angleDiff(cur.refBearing, deg) < 30) {
      const heading = bearing(c.from, c.to);
      if (c.from.c !== c.to.c || c.from.r !== c.to.r) if (aspectFor(heading, cur.refBearing, RULES) === "bug") out.push("Bug zum Sensor");
    }
  } else {
    if (prev && EM_RANK[cur.emission] > EM_RANK[prev.emission]) out.push(cur.emission === "frei" ? "seit dein Radar frei strahlt" : "seit du wieder abstrahlst");
    if (cur.emission === "frei" && !prev) out.push("dein Radar strahlt frei");
    if (cur.jam) out.push("der Störsender strahlt (Abstrahlung 6)");
    if (prev && SP_RANK[cur.speed] > SP_RANK[prev.speed]) out.push("seit du schneller fährst");
    if (cur.gunTarget) out.push("Mündungsfeuer");
    if (cur.waffe) out.push(cur.waffe.art === "mine" ? "Minenausstoß" : "dein Abschuss verrät dich");
    if (cur.heli) out.push("Hubschrauberstart");
  }
  return out;
}

/** Gründe, warum eine Peilung wegfällt oder neu dazukommt: Land, Entfernung, Wetter. */
function geometryReasons(c: Ctx, lost: boolean, deg: number | null): string[] {
  const out: string[] = [];
  const m = markFor(c.s, c.from, deg, ["kuestenradar", "schnellboot", "aufklaerer"]);
  if (m) {
    const losBefore = hasLos(c.s.map, m.pos, c.from);
    const losNow = hasLos(c.s.map, m.pos, c.to);
    if (lost && losBefore && !losNow) out.push("Land deckt dich ab");
    if (!lost && !losBefore && losNow) out.push("du bist aus der Landabdeckung heraus");
    const r = sensorRange(m.kind, c.env, RULES) + RULES.esm.rangeBonus;
    if (lost && dist(m.pos, c.to) > r) out.push("du bist außer Reichweite");
  }
  if (lost && c.prevEnv?.weather === "ducting" && c.env.weather !== "ducting") out.push("die Überreichweite ist vorbei");
  if (!lost && c.env.weather === "ducting" && c.prevEnv?.weather !== "ducting") out.push("Überreichweite");
  return out;
}

function because(r: string[]): string {
  return r.length ? ` – ${r.slice(0, 2).join(" und ")}` : "";
}

function attackLines(a: AttackRecord, anim: AttackAnim | null): FeedbackLine[] {
  if (a.by === "spieler" || a.kind === "geschuetz") return [{ tone: a.hits ? "gut" : "info", text: a.lines[0] ?? "Schuss abgegeben." }];
  const x = anim ?? parseAttack(a);
  const who = x.target === "versorger" ? "Versorger" : "Rumpf";
  if (a.kind === "mine") return [{ tone: "schlecht", text: x.damage ? `Minentreffer – ${who} −${x.damage}.` : `Minentreffer – ${who} beschädigt.` }];
  if (x.wrongPlace) return [{ tone: "gut", text: a.kind === "torpedo" ? "Der Angriff galt einem falschen Ort – vorbei." : `${x.count} Flugkörper suchen an einem falschen Ort und fliegen vorbei.` }];
  if (a.kind === "torpedo") {
    const name = (a.lines[0] ?? "Torpedo").replace(/[!(].*$/, "").trim();
    const p = x.evade !== null && x.evade > 0 ? ` (Abwehr ${Math.round(x.evade * 100)} %)` : "";
    return [{ tone: x.hits ? "schlecht" : "gut", text: x.hits ? `${name}: Treffer${p} – ${who} −${x.damage}.` : `${name}: verliert dich${p}.` }];
  }
  const used: string[] = [];
  if (x.flaFired) used.push(`Fla-FK ${x.flaKilled}`);
  if (x.decoys) used.push(`Täuschkörper ${x.decoyFooled}`);
  if (x.ciwsKilled) used.push(`Nahbereich ${x.ciwsKilled}`);
  const tail = x.warning ? ` Warnzeit ${x.warning}.` : "";
  const on = x.target === "versorger" ? " auf den Versorger" : "";
  return [
    {
      tone: x.hits ? "schlecht" : "gut",
      text: `Anflug${on} ${x.count} Flugkörper: ${used.join(", ") || "keine Abwehr"} – ${x.hits ? `${x.hits} Treffer, ${who} −${x.damage}` : "alle abgewehrt"}.${tail}`,
    },
  ];
}

function bearingsOf(list: BearingLine[], turn: number): BearingLine[] {
  return list.filter((b) => b.turn === turn && b.label !== PEIL_QUELLE.feuerleitung);
}

export function turnFeedback(s: GameState): Feedback | null {
  const n = s.log.length;
  const rec = s.log[n - 1];
  if (!rec) return null;
  const cur = rec.orders;
  const prev = s.log[n - 2]?.orders ?? null;
  const msgs = s.messages.filter((m) => m.turn === n);
  const c: Ctx = { s, cur, prev, from: rec.from, to: rec.to, turn: n, breaks: msgs.filter((m) => m.event?.art === "kette"), env: rec.env, prevEnv: s.log[n - 2]?.env ?? null };
  const lines: FeedbackLine[] = [];

  const anims = attacksOf(s, n);
  let ai = 0;
  for (const a of rec.attacks) lines.push(...attackLines(a, a.by === "spieler" || a.kind === "geschuetz" ? null : (anims[ai++] ?? null)));

  const before = knownChains(s, n - 1);
  const after = knownChains(s, n);
  for (const k of after) {
    const b = before.find((x) => x.side === k.side);
    if (!b || b.stage === k.stage) continue;
    const up = k.stage > b.stage;
    const vague = k.sure ? "" : " (vermutet)";
    const why = up ? because(signatureReasons(c, false, k.bearing)) : because(signatureReasons(c, true, b.bearing));
    const ev = up && k.evidence[0] ? ` (${k.evidence[0].text})` : "";
    lines.push({
      tone: up ? "schlecht" : "gut",
      text: `${k.name}: ${stageName(b.stage)} → ${stageName(k.stage)}${vague}${ev}${why || (!up && !k.evidence.length ? " – keine neue Spur gemeldet" : "")}.`,
    });
  }

  // Peilungen: welche sind weg, welche neu? (gleiche Art, Richtung ±25°)
  const old = bearingsOf(s.bearings, n - 1);
  const now = bearingsOf(s.bearings, n);
  for (const o of old) {
    if (now.some((x) => x.label === o.label && angleDiff(x.bearing, o.bearing) <= 25)) continue;
    const wasTrack = s.messages.some((m) => m.turn === n - 1 && m.event?.art === "verfolgung" && m.event.peilung !== undefined && angleDiff(m.event.peilung, o.bearing) < 1);
    lines.push({ tone: "gut", text: `${o.label} auf ${fmtBearing(o.bearing)} ${wasTrack ? "verfolgt" : "tastet"} nicht mehr${because(geometryReasons(c, true, o.bearing))}.` });
  }
  for (const x of now) {
    if (old.some((o) => o.label === x.label && angleDiff(x.bearing, o.bearing) <= 25)) continue;
    lines.push({ tone: "schlecht", text: `Neu: ${x.label} auf ${fmtBearing(x.bearing)}${because(geometryReasons(c, false, x.bearing))}.` });
  }

  for (const m of msgs) {
    const e = m.event;
    if (e?.art === "sichtung" || e?.art === "sonar" || e?.art === "aktivsonar") lines.push({ tone: e.art === "aktivsonar" ? "schlecht" : "info", text: m.text.replace(/ In Reichweite des Bordgeschützes\./, " (Geschütz in Reichweite).") });
    else if (e?.art === "wetter" || e?.art === "auftrag") lines.push({ tone: e.art === "auftrag" && m.level === "info" ? "gut" : "info", text: m.text });
    else if (e?.art === "mine" && e.quelle === "Minenmeidesonar") lines.push({ tone: "info", text: m.text });
    else if (/^Brand gelöscht/.test(m.text)) lines.push({ tone: "gut", text: "Brand gelöscht – IR und Sicht wieder normal." });
  }
  if (s.status !== "laufend" && n === s.log.length) {
    lines.push({ tone: s.status === "durchbruch" ? "gut" : "schlecht", text: `${buildDebrief(s, RULES).title}.` });
  }
  for (const m of msgs) {
    const e = m.event;
    if (e?.art === "verrat" || (e?.art === "kette" && e.waffe)) lines.push({ tone: e.art === "verrat" ? "schlecht" : "gut", text: m.text });
    else if (e?.art === "befehl" || e?.art === "ereignis" || e?.art === "nebenziel") lines.push({ tone: e.art === "nebenziel" && e.ok ? "gut" : e.art === "nebenziel" && e.ok === false ? "schlecht" : "info", text: m.text });
    else if (e?.art === "kettensprung") lines.push({ tone: "schlecht", text: m.text.replace(/^KETTE:\s*/, "Kettensprung: ") });
    else if (e?.art === "mine" && e.quelle === "Minenverdacht") lines.push({ tone: "info", text: m.text });
  }
  if (!lines.length) lines.push({ tone: "info", text: "Keine neuen Hinweise auf den Gegner – das heißt nicht, dass du sicher bist." });
  // Wichtigste zuerst: Angriffe und Verschlechterungen, dann Besserungen, dann Hinweise (stabil)
  const rank: Record<Tone, number> = { schlecht: 0, gut: 1, info: 2 };
  const sorted = lines.map((l, i) => ({ l, i })).sort((a, b) => rank[a.l.tone] - rank[b.l.tone] || a.i - b.i).map((x) => x.l);
  return { turn: n, lines: sorted };
}
