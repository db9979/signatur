// Lehren aus der Fahrt (0.6.0, Vorlage Spielerlebnis 1): höchstens drei Lehren und ein Lob, nach Wirkung geordnet
// (wie viele Kontakte, Kettenschritte bzw. Treffer die Ursache hatte). Reine Funktion über Fahrtprotokoll und Regeln –
// gelesen werden nur log, briefErrors, Lagebrief-Marken, Ereignisse und der Endzustand.
import type { Hex } from "./hex.ts";
import { bearing, dist, fmtBearing, key, neighbors } from "./hex.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { decoyChance } from "./defense.ts";
import { isWater } from "./map.ts";
import { objectiveHexes, turnsOf } from "./mission.ts";
import { SPEED_NAMES } from "./ship.ts";
import { threatName } from "./units.ts";
import { sideGoalResults } from "./events.ts";
import type { ContactRecord, GameState, TurnRecord } from "./types.ts";
import { waffenLehre, waffenLob } from "./lessons-waffen.ts";

export type LehreArt =
  | "abstrahlung"
  | "fahrt"
  | "breitseite"
  | "haken"
  | "abwehr"
  | "uboot"
  | "lagebrief"
  | "zeit"
  | "mine"
  | "nacht"
  | "warnzeit"
  | "fischer"
  | "waffe" // 0.7: teurer Waffeneinsatz
  // Lob
  | "schatten"
  | "haken_gut"
  | "abwehr_gut"
  | "ruhig"
  | "spuernase"
  | "eilig"
  | "unversehrt"
  | "nebenziel"
  | "waffe_gut" // 0.7: Waffe brach ein Kettenglied
  | "durchgehalten";

export interface Lehre {
  art: LehreArt;
  zug: number; // Zug zum Ansehen (0 = ganze Fahrt)
  text: string; // was geschah
  hilfe: string; // was geholfen hätte (beim Lob: warum es gut war)
  wirkung: number; // Gewicht für die Reihenfolge (Kontakte, Kettenschritte, Treffer)
  hex?: Hex; // Ort zum Zeigen (wahre Lage, nur Nachbesprechung)
}

export interface Lessons {
  lehren: Lehre[]; // höchstens 3, stärkste Wirkung zuerst
  lob: Lehre; // genau eines
}

const hits = (t: TurnRecord): ContactRecord[] => t.contacts.filter((c) => c.hit && c.target !== "frachter" && c.target !== "versorger");

/** Kettenschritte nach oben in diesem Zug (über alle Seiten). */
function chainSteps(s: GameState, i: number): number {
  const t = s.log[i] as TurnRecord;
  const prev = s.log[i - 1];
  let n = 0;
  for (const [id, v] of Object.entries(t.chains)) n += Math.max(0, v - (prev?.chains[id] ?? 0));
  return n;
}

const list = (zs: number[]): string => {
  const u = [...new Set(zs)].sort((a, b) => a - b);
  return u.length === 1 ? `Zug ${u[0]}` : `Zug ${u.slice(0, -1).join(", ")} und ${u[u.length - 1]}`;
};

function abstrahlung(s: GameState): Lehre | null {
  const free = s.log.filter((t) => t.orders.emission === "frei" || t.orders.jam);
  const heard = s.log.flatMap((t, i) => (t.orders.emission === "frei" || t.orders.jam ? hits(t).filter((c) => c.sig === "abstrahlung").map((c) => ({ c, i })) : []));
  const first = heard[0];
  if (!free.length || !first) return null;
  const steps = [...new Set(heard.map((x) => x.i))].reduce((a, i) => a + chainSteps(s, i), 0);
  return {
    art: "abstrahlung",
    zug: first.c.turn,
    text: `Dein Radar sendete ${free.length} ${free.length === 1 ? "Zug" : "Züge"}; die ${threatName(first.c)} hatte dich ab Zug ${first.c.turn}.`,
    hilfe: "Abstrahlung begrenzt (3) oder still (1): Peilsensoren hören nur, was du sendest – ab Abstrahlung 5 liefern sie sogar einen Ort.",
    wirkung: heard.length + steps,
  };
}

function fahrt(s: GameState): Lehre | null {
  const heard = s.log.flatMap((t, i) => (t.orders.speed === "aeusserste" ? hits(t).filter((c) => c.sig === "akustik").map((c) => ({ c, i })) : []));
  const first = heard[0];
  if (!first) return null;
  const steps = [...new Set(heard.map((x) => x.i))].reduce((a, i) => a + chainSteps(s, i), 0);
  return {
    art: "fahrt",
    zug: first.c.turn,
    text: `Bei Äußerster Fahrt hörte dich ${artikel(threatName(first.c))} in ${list(heard.map((x) => x.c.turn))}.`,
    hilfe: `Äußerste Fahrt hebt die Akustik um ${RULES.speedMods.aeusserste.akustik}; in Hörweite Marsch- oder Schleichfahrt (Schleich −1).`,
    wirkung: heard.length + steps,
  };
}

/** War der Ort des Sensors bekannt (Lagebrief-Marke gleicher Art ≤ 2 Hex oder eigene Sichtung vorher)? */
function known(s: GameState, c: ContactRecord, at: Hex | undefined, before: number): boolean {
  if (!at) return false;
  if (s.marks.some((m) => m.source === "lagebrief" && m.kind === c.type && dist(m.pos, at) <= 2)) return true;
  return s.log.some((t) => t.turn < before && (t.sightings ?? []).includes(c.threatId));
}

function breitseite(s: GameState, R: Rules): Lehre | null {
  const found = s.log.flatMap((t, i) =>
    hits(t)
      .filter((c) => c.aspect === "breit" && (c.sig === "radar" || c.sig === "sicht") && known(s, c, t.threatPos[c.threatId], t.turn))
      .map((c) => ({ c, t, i })),
  );
  const first = found[0];
  if (!first) return null;
  const pos = first.t.threatPos[first.c.threatId] as Hex;
  const steps = [...new Set(found.map((x) => x.i))].reduce((a, i) => a + chainSteps(s, i), 0);
  const sig = first.c.sig === "radar" ? "Radar" : "Sicht";
  return {
    art: "breitseite",
    zug: first.c.turn,
    text: `Zug ${first.c.turn}: Breitseite ${zum(threatName(first.c))} in Peilung ${fmtBearing(bearing(first.t.to, pos))} – sein Ort war bekannt.`,
    hilfe: `Bug oder Heck zum bekannten Sensor zeigen senkt ${sig} um ${R.aspect.breit - R.aspect.bug} gegenüber der Breitseite.`,
    wirkung: found.length + steps,
    hex: pos,
  };
}

function haken(s: GameState): Lehre | null {
  for (let i = 0; i + 1 < s.log.length; i++) {
    const t = s.log[i] as TurnRecord;
    const n = s.log[i + 1] as TurnRecord;
    const reported = Object.entries(t.chains).some(([id, v]) => id !== "minen" && v >= 3);
    const attacked = n.attacks.filter((a) => a.by !== "spieler" && a.kind !== "mine");
    if (!reported || !attacked.length || n.events.some((e) => e.startsWith("Haken geschlagen"))) continue;
    const h = attacked.reduce((a, x) => a + x.hits, 0);
    return {
      art: "haken",
      zug: n.turn,
      text: `Nach der Meldung in Zug ${t.turn} hätte ein Haken in Zug ${n.turn} die Feuerlösung gebrochen${h ? ` – es gab ${h} Treffer` : ""}.`,
      hilfe: `Haken: mindestens ${RULES.haken.minHex} Hex und Kurswechsel ab ${RULES.haken.minTurnDeg}° – die Meldung wird ungültig, die Kette fällt auf Verfolgen.`,
      wirkung: 2 + 3 * h,
    };
  }
  return null;
}

function abwehr(s: GameState, R: Rules): Lehre | null {
  for (const t of s.log) {
    for (const a of t.attacks) {
      const fk = a.detail?.flugkoerper ?? [];
      const tk = fk.filter((m) => m.tk !== null);
      const radar = t.sigs.radar;
      if (!tk.length || radar < 4) continue;
      const p = Math.round(100 * decoyChance(radar, R));
      const p2 = Math.round(100 * decoyChance(2, R));
      return {
        art: "abwehr",
        zug: t.turn,
        text: `Zug ${t.turn}: Täuschkörper wirken bei Radar ${radar} nur mit ${p} % – bei Radar 2 wären es ${p2} %.`,
        hilfe: "Vor dem Anflug die Radarsignatur senken: Bug zum Schützen, Schleichfahrt, radarabsorbierende Beschichtung.",
        wirkung: tk.filter((m) => m.tk === false).length + 3 * a.hits,
      };
    }
  }
  return null;
}

function uboot(s: GameState): Lehre | null {
  if (s.ship.cls !== "uboot") return null;
  const found = s.log.flatMap((t, i) => (t.orders.snorkel || t.depth === "aufgetaucht" ? hits(t).map((c) => ({ c, t, i })) : []));
  const first = found[0];
  if (!first) return null;
  const what = first.t.orders.snorkel ? "Schnorcheln" : "Aufgetaucht";
  const pos = first.t.threatPos[first.c.threatId];
  const near = pos ? ` neben ${artikelDat(threatName(first.c))}` : "";
  const steps = [...new Set(found.map((x) => x.i))].reduce((a, i) => a + chainSteps(s, i), 0);
  return {
    art: "uboot",
    zug: first.t.turn,
    text: `${what} in Zug ${first.t.turn}${near}: ${threatName(first.c)} hatte dich (${first.c.channel ?? first.c.sig}).`,
    hilfe: s.layer ? "Unter der Sprungschicht (Tief) wärst du leiser gewesen: Überwasser-Sonar hört dort Akustik −2." : "Tief und schleichend wärst du leiser gewesen; schnorcheln, wo kein Gegner in Hörweite ist.",
    wirkung: found.length + steps,
    ...(pos ? { hex: pos } : {}),
  };
}

function lagebrief(s: GameState): Lehre | null {
  let best: Lehre | null = null;
  for (const e of s.briefErrors) {
    if (e.kind !== "fehlt" || !e.threatId) continue;
    const hs = s.log.flatMap((t) => hits(t).filter((c) => c.threatId === e.threatId));
    const att = s.log.flatMap((t) => t.attacks.filter((a) => a.by === e.threatId));
    const first = hs[0]?.turn ?? att[0]?.turn;
    if (first === undefined) continue;
    const th = s.threats.find((x) => x.id === e.threatId);
    const name = th ? threatName(th) : threatName({ type: e.type });
    const w = hs.length + 2 * att.length + 3 * att.reduce((a, x) => a + x.hits, 0);
    if (best && best.wirkung >= w) continue;
    const pos = s.log.find((t) => t.turn === first)?.threatPos[e.threatId];
    best = {
      art: "lagebrief",
      zug: first,
      text: `Der Lagebrief nannte „${name}“ nicht – ab Zug ${first} hatte es dich.`,
      hilfe: "Der Lagebrief ist nicht vollständig (Normal 1, Schwer 2 Angaben falsch): eigene Peilungen und Sichtungen zählen mehr als seine Marken.",
      wirkung: w,
      ...(pos ? { hex: pos } : {}),
    };
  }
  return best;
}

function zeit(s: GameState, R: Rules): Lehre | null {
  if (s.status !== "zeit") return null;
  const slow = s.log.filter((t) => t.orders.speed === "schleich" || !t.orders.path.length);
  const goals = objectiveHexes(s);
  const left = goals.length ? (distField(s.map, goals).get(key(s.ship.pos)) ?? null) : null;
  const firstSlow = slow[0]?.turn ?? 1;
  const early = s.log.slice(0, 4).filter((t) => t.orders.speed === "schleich" || !t.orders.path.length).length;
  const what = early >= 2 ? `${early} Züge Schleichfahrt oder Liegen zu Beginn` : `${slow.length} Züge Schleichfahrt oder Liegen`;
  return {
    art: "zeit",
    zug: firstSlow,
    text: `${what} kosteten am Ende die Zeit${left ? ` – es fehlten ${left} Hex` : ""}.`,
    hilfe: `Die Zuganzahl (${turnsOf(s, R)}) reicht bei Marschfahrt mit Reserve; Schleichfahrt nur, wo ein Sensor dich hören kann.`,
    wirkung: 8 + slow.length,
  };
}

function mine(s: GameState): Lehre | null {
  const shipMine = (a: { kind: string; by: string; target?: string }) => a.kind === "mine" && a.by !== "spieler" && a.target !== "versorger";
  const t = s.log.find((x) => x.attacks.some(shipMine));
  if (!t) return null;
  const n = s.log.reduce((a, x) => a + x.attacks.filter(shipMine).length, 0);
  const m = t.mines.find((x) => x.hit);
  return {
    art: "mine",
    zug: t.turn,
    text: `Mine in Zug ${t.turn} bei ${SPEED_NAMES[t.orders.speed]}${t.orders.degauss ? "" : " ohne Entmagnetisierung"}.`,
    hilfe: "Minen liegen nur im Flachwasser: meiden, oder schleichend und entmagnetisiert hindurch (Minen zünden bei 2W6 + Signatur ≥ 9). Nach einem Treffer sind die Nachbarfelder als „Minen?“ markiert.",
    wirkung: 4 * n,
    ...(m ? { hex: m.at } : {}),
  };
}

function nacht(s: GameState): Lehre | null {
  if (s.ship.cls === "uboot") return null;
  const found = s.log.flatMap((t) => (t.env.night && !t.orders.darken ? hits(t).filter((c) => c.sig === "sicht") : []));
  const first = found[0];
  if (!first) return null;
  return {
    art: "nacht",
    zug: first.turn,
    text: `Nachts sah dich ${artikel(threatName(first))} in Zug ${first.turn} – du warst nicht abgedunkelt.`,
    hilfe: `Abdunkeln (nachts, ohne KP) senkt die Sicht um ${-RULES.darken.sicht}.`,
    wirkung: found.length,
  };
}

function warnzeit(s: GameState): Lehre | null {
  for (const t of s.log)
    for (const a of t.attacks)
      if (a.detail?.warnzeit === "kurz" && t.orders.emission === "still" && a.hits > 0)
        return {
          art: "warnzeit",
          zug: t.turn,
          text: `Zug ${t.turn}: Abstrahlung still – die Warnzeit war kurz, nur der Nahbereich wehrte ab.`,
          hilfe: "Ist die Feuerlösung schon da, hilft ein Haken mehr als Stille; mit begrenzter Abstrahlung bleiben Täuschkörper nutzbar.",
          wirkung: 3 * a.hits,
        };
  return null;
}

function fischer(s: GameState): Lehre | null {
  const found = s.log.flatMap((t) => hits(t).filter((c) => c.type === "fischer"));
  const first = found[0];
  if (!first) return null;
  return {
    art: "fischer",
    zug: first.turn,
    text: `${threatName(first)} meldete dich in ${list(found.map((c) => c.turn))}.`,
    hilfe: "Mindestens 3 Hex Abstand halten (er sieht 2–3 Hex) oder ihn mit dem Bordgeschütz ausschalten (2 KP).",
    wirkung: found.length,
  };
}

// ---------- Lob ----------

function praise(s: GameState, R: Rules): Lehre[] {
  const out: Lehre[] = [];
  const ok = s.status === "durchbruch";
  const maxChain = Math.max(0, ...s.log.flatMap((t) => Object.values(t.chains)));
  if (ok && maxChain <= 1) out.push({ art: "schatten", zug: 0, text: "Du bliebst im Schatten: nie über Kette 1.", hilfe: "Wer nicht gemeldet wird, wird nicht beschossen.", wirkung: 10 });
  const hk = s.log.find((t) => t.events.some((e) => e.startsWith("Haken geschlagen")));
  if (hk) out.push({ art: "haken_gut", zug: hk.turn, text: `Dein Haken in Zug ${hk.turn} machte die Meldung ungültig.`, hilfe: "Die Kette fiel auf Verfolgen – die Feuerlösung war weg.", wirkung: 6 });
  const def = s.log.flatMap((t) => t.attacks.filter((a) => a.by !== "spieler" && a.kind === "flugkoerper" && a.hits === 0 && !a.detail?.fehlziel).map((a) => ({ a, t })));
  const d0 = def[0];
  if (d0) out.push({ art: "abwehr_gut", zug: d0.t.turn, text: `Zug ${d0.t.turn}: Anflug von ${d0.a.count} Flugkörpern vollständig abgewehrt.`, hilfe: "Abwehr gestaffelt eingesetzt – kein Treffer.", wirkung: 2 + d0.a.count });
  const quiet = s.log.filter((t) => Object.values(t.chains).every((c) => c === 0)).length;
  if (s.log.length >= 4 && quiet * 2 >= s.log.length) out.push({ art: "ruhig", zug: 0, text: `${quiet} von ${s.log.length} Zügen ohne jede Kette.`, hilfe: "Niedrige Signatur zur richtigen Zeit.", wirkung: Math.round(quiet / 2) });
  const seen = new Set(s.log.flatMap((t) => t.sightings ?? []));
  const found = s.briefErrors.find((e) => e.kind === "fehlt" && e.threatId && seen.has(e.threatId));
  if (found) {
    const th = s.threats.find((x) => x.id === found.threatId);
    const z = s.log.find((t) => (t.sightings ?? []).includes(found.threatId as string))?.turn ?? 0;
    out.push({ art: "spuernase", zug: z, text: `Du hast ${artikel(th ? threatName(th) : threatName({ type: found.type }))} selbst aufgeklärt, obwohl der Lagebrief es verschwieg.`, hilfe: "Eigene Aufklärung schlägt jeden Lagebrief.", wirkung: 5 });
  }
  const left = turnsOf(s, R) - s.log.length;
  if (ok && left >= 3) out.push({ art: "eilig", zug: 0, text: `Auftrag mit ${left} Zügen Reserve erfüllt.`, hilfe: "Zügig, wo es ging – jeder übrige Zug bringt Punkte.", wirkung: left });
  if (ok && s.ship.hits === 0) out.push({ art: "unversehrt", zug: 0, text: "Kein einziger Treffer auf dein Schiff.", hilfe: "Rumpf heil – volle Rumpfpunkte.", wirkung: 4 });
  const side = sideGoalResults(s).find((x) => x.ok);
  if (side) out.push({ art: "nebenziel", zug: side.zug, text: `Nebenziel erfüllt: ${side.titel}.`, hilfe: `Bonus +${side.bonus} Punkte.`, wirkung: 5 });
  const wl = waffenLob(s);
  if (wl) out.push(wl);
  return out;
}

/** Lehren und Lob einer (beendeten oder laufenden) Fahrt. */
export function lessonsFor(s: GameState, R: Rules = RULES): Lessons {
  const all = [abstrahlung(s), fahrt(s), breitseite(s, R), haken(s), abwehr(s, R), uboot(s), lagebrief(s), zeit(s, R), mine(s), nacht(s), warnzeit(s), fischer(s), waffenLehre(s)].filter(
    (x): x is Lehre => !!x && x.wirkung > 0,
  );
  const order = (a: Lehre, b: Lehre) => b.wirkung - a.wirkung || a.zug - b.zug;
  const lob = praise(s, R).sort(order)[0] ?? {
    art: "durchgehalten" as const,
    zug: 0,
    text: s.log.length ? `Du hast ${s.log.length} ${s.log.length === 1 ? "Zug" : "Züge"} lang kommandiert.` : "Ausgelaufen.",
    hilfe: "Jede Nachbesprechung macht die nächste Fahrt leichter.",
    wirkung: 0,
  };
  return { lehren: all.sort(order).slice(0, 3), lob };
}

// Artikel für die Gegnernamen (Nominativ, Dativ, „zum/zur“).
const FEM = ["Peilstation", "Flugkörperbatterie", "Fregatte", "Horchkette", "Funkpeilstelle", "Batterie"];
const NEUT = ["Küstenradar", "U-Boot", "Schnellboot", "Handelsschiff"];
const genus = (name: string): "f" | "n" | "m" => (FEM.some((f) => name.endsWith(f)) ? "f" : NEUT.some((n) => name.endsWith(n)) ? "n" : "m");
function artikel(name: string): string {
  return `${{ f: "die", n: "das", m: "der" }[genus(name)]} ${name}`;
}
function artikelDat(name: string): string {
  return `${genus(name) === "f" ? "der" : "dem"} ${name}`;
}
function zum(name: string): string {
  return `${genus(name) === "f" ? "zur" : "zum"} ${name}`;
}

/** Wasser-Entfernung jedes Felds zum nächsten Zielfeld. */
function distField(m: GameState["map"], goals: Hex[]): Map<string, number> {
  const out = new Map<string, number>();
  let front = goals.filter((g) => isWater(m, g));
  for (const g of front) out.set(key(g), 0);
  for (let d = 1; front.length; d++) {
    const nx: Hex[] = [];
    for (const h of front)
      for (const n of neighbors(h)) {
        if (!isWater(m, n) || out.has(key(n))) continue;
        out.set(key(n), d);
        nx.push(n);
      }
    front = nx;
  }
  return out;
}
