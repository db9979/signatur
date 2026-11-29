// Laufbahn (REGELN 17): Dienstgrade, Erfahrung und Freischaltungen – reine Funktionen über der Liste der
// Fahrtergebnisse (FahrtErgebnis, älteste zuerst). Bestehende Spieler: die Erfahrung wird aus den gespeicherten
// Ergebnissen nachberechnet. Tagesfahrt ist immer offen; mit „Alles freischalten“ gespielte, noch gesperrte Inhalte
// bringen keine Erfahrung.
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import type { FahrtErgebnis } from "./awards.ts";
import { THEATER_KEYS } from "./theaters.ts";
import { MISSION_KEYS } from "./mission.ts";
import type { Difficulty, MissionKey, ShipClass, TheaterKey } from "./types.ts";

/** Spielart für Freischaltungen: normale Fahrt, Schnellfahrt, Feldzug, Tagesfahrt (immer offen). */
export type CareerMode = "normal" | "schnell" | "feldzug" | "tagesfahrt";

export interface RankInfo {
  index: number; // 0 = Fähnrich zur See … 6 = Flottillenadmiral
  key: string;
  name: string;
  xp: number; // Schwelle dieses Dienstgrads
  next: { name: string; xp: number } | null;
}

export interface XpEntry {
  index: number; // Position in der Ergebnisliste
  xp: number; // Erfahrung dieser Fahrt
  parts: { label: string; xp: number }[];
  locked: boolean; // mit „Alles freischalten“ gespielt, noch gesperrt: keine Erfahrung
}

export interface Career {
  xp: number;
  rank: RankInfo;
  missing: number; // Erfahrung bis zum nächsten Dienstgrad (0 beim höchsten)
  rides: number; // gezählte Fahrten (inkl. Einführung)
  passed: { missions: MissionKey[]; theaters: TheaterKey[]; ships: ShipClass[] }; // erstmals bestanden (gezählt)
  log: XpEntry[];
}

export interface Unlocked {
  ships: ShipClass[];
  theaters: TheaterKey[];
  missions: MissionKey[];
  difficulties: Difficulty[];
  modes: CareerMode[];
  ubootTheaters: TheaterKey[]; // Schauplätze, auf denen das U-Boot schon fährt
  badge: boolean; // Flottillenadmiral: Auszeichnung und eigenes Abzeichen
}

export interface Selection {
  shipClass: ShipClass;
  theater: TheaterKey;
  mission: MissionKey;
  difficulty: Difficulty;
  mode?: CareerMode; // fehlt: normal
}

export interface CareerOptions {
  allesFreischalten?: boolean; // Schalter „Alles freischalten“ (nur zum Spielen; Erfahrung bleibt streng)
}

/** Dienstgrad zu einer Erfahrung. */
export function rankOf(xp: number, R: Rules = RULES): RankInfo {
  const ranks = R.laufbahn.ranks;
  let i = 0;
  while (i + 1 < ranks.length && xp >= (ranks[i + 1] as { xp: number }).xp) i++;
  const r = ranks[i] as { key: string; name: string; xp: number };
  const n = ranks[i + 1];
  return { index: i, key: r.key, name: r.name, xp: r.xp, next: n ? { name: n.name, xp: n.xp } : null };
}

/** Freischaltungen eines Dienstgrads (ohne Schalter). */
export function unlockedAt(rankIndex: number, R: Rules = RULES): Unlocked {
  const L = R.laufbahn;
  const out: Unlocked = { ships: [], theaters: [], missions: [], difficulties: [], modes: [], ubootTheaters: [], badge: rankIndex >= L.ranks.length - 1 };
  for (const [i, u] of L.unlocks.entries()) {
    if (i > rankIndex) break;
    out.ships.push(...u.ships);
    out.theaters.push(...u.theaters);
    out.missions.push(...u.missions);
    out.difficulties.push(...u.difficulties);
    out.modes.push(...(u.modes as CareerMode[]));
  }
  out.ubootTheaters = THEATER_KEYS.filter((t) => rankIndex >= L.ubootTheatersFrom[t] && out.theaters.includes(t));
  return out;
}

const everything = (R: Rules): Unlocked => ({
  ships: ["korvette", "fregatte", "uboot"],
  theaters: [...THEATER_KEYS],
  missions: [...MISSION_KEYS],
  difficulties: ["leicht", "normal", "schwer"],
  modes: ["normal", "schnell", "feldzug", "tagesfahrt"],
  ubootTheaters: [...THEATER_KEYS],
  badge: unlockedAt(R.laufbahn.ranks.length - 1, R).badge,
});

/** Was ist freigeschaltet? Mit `allesFreischalten` alles (zum Spielen). */
export function unlocked(career: Pick<Career, "rank">, opts: CareerOptions = {}, R: Rules = RULES): Unlocked {
  return opts.allesFreischalten ? everything(R) : unlockedAt(career.rank.index, R);
}

/** Darf diese Auswahl gespielt werden? Tagesfahrt immer. */
export function isUnlocked(career: Pick<Career, "rank">, sel: Selection, opts: CareerOptions = {}, R: Rules = RULES): boolean {
  if (sel.mode === "tagesfahrt") return true;
  const u = unlocked(career, opts, R);
  const mode = sel.mode ?? "normal";
  // Feldzug: Schauplätze und Missionen legt der Feldzug fest; es zählen Spielart und Schiff
  if (mode === "feldzug") return u.modes.includes("feldzug") && u.ships.includes(sel.shipClass);
  return (
    u.modes.includes(mode) &&
    u.ships.includes(sel.shipClass) &&
    u.theaters.includes(sel.theater) &&
    u.missions.includes(sel.mission) &&
    u.difficulties.includes(sel.difficulty) &&
    (sel.shipClass !== "uboot" || u.ubootTheaters.includes(sel.theater))
  );
}

/** Spielart eines Ergebnisses: Tagesfahrt (date gesetzt), Feldzug-Etappe, Schnellfahrt, sonst normal. */
export function resultMode(r: FahrtErgebnis): CareerMode {
  return r.date ? "tagesfahrt" : r.feldzug ? "feldzug" : r.mode === "schnell" ? "schnell" : "normal";
}

/** Laufbahn aus allen Fahrtergebnissen (älteste zuerst; die Einführung zählt als erste Fahrt). */
export function careerFrom(results: FahrtErgebnis[], R: Rules = RULES): Career {
  const L = R.laufbahn;
  const passed = { missions: [] as MissionKey[], theaters: [] as TheaterKey[], ships: [] as ShipClass[] };
  const log: XpEntry[] = [];
  let xp = 0;
  for (const [index, r] of results.entries()) {
    const mode = resultMode(r);
    const sel: Selection = { shipClass: r.shipClass, theater: r.theater, mission: r.mission, difficulty: r.difficulty, mode };
    const locked = !isUnlocked({ rank: rankOf(xp, R) }, sel, {}, R);
    const parts: { label: string; xp: number }[] = [];
    if (!locked) {
      const quick = mode === "schnell";
      const pts = Math.max(0, Math.round(r.score * (quick ? L.quickShare : 1)));
      parts.push({ label: quick ? "Punkte der Schnellfahrt (halb)" : "Punkte der Fahrt", xp: pts });
      if (r.success && !quick) {
        if (!passed.missions.includes(r.mission)) {
          passed.missions.push(r.mission);
          parts.push({ label: `Erstmals bestanden: ${R.missions[r.mission].name}`, xp: L.firstBonus });
        }
        if (!passed.theaters.includes(r.theater)) {
          passed.theaters.push(r.theater);
          parts.push({ label: `Erstmals bestanden: ${R.theaters[r.theater].name}`, xp: L.firstBonus });
        }
        if (!passed.ships.includes(r.shipClass)) {
          passed.ships.push(r.shipClass);
          parts.push({ label: `Erstmals bestanden: ${R.classes[r.shipClass].name}`, xp: L.firstBonus });
        }
      }
      if (mode === "tagesfahrt") parts.push({ label: "Tagesfahrt", xp: L.dailyBonus });
    }
    const gain = parts.reduce((a, p) => a + p.xp, 0);
    xp += gain;
    log.push({ index, xp: gain, parts, locked });
  }
  const rank = rankOf(xp, R);
  return { xp, rank, missing: rank.next ? rank.next.xp - xp : 0, rides: results.length, passed, log };
}

export interface RideSuggestion extends Selection {
  grund: string; // kurze Begründung für die Startseite
  art: "knapp" | "neu" | "offen" | "steigern" | "tagesfahrt";
}

const tag = (R: Rules, s: Pick<Selection, "shipClass" | "theater" | "mission">) => `${R.missions[s.mission].name} · ${R.theaters[s.theater].name} · ${R.classes[s.shipClass].name}`;

/** Vorschlag „Nächste Fahrt“: knapp gescheitert → neu freigeschaltet → noch nicht bestanden → Schwierigkeit steigern. */
export function nextRideSuggestion(career: Career, results: FahrtErgebnis[], R: Rules = RULES, opts: CareerOptions = {}): RideSuggestion {
  const u = unlocked(career, opts, R);
  const ok = (s: Selection) => isUnlocked(career, s, opts, R) && R.missionsFor[s.shipClass].includes(s.mission) && R.missionsAt[s.theater].includes(s.mission);
  const wonSame = (s: Pick<Selection, "shipClass" | "theater" | "mission">) => results.some((r) => r.success && r.shipClass === s.shipClass && r.theater === s.theater && r.mission === s.mission);
  // 1. Letzte normale Fahrt knapp gescheitert (Zeit/Versorger oder spät gesunken) und seither nicht bestanden
  const last = [...results].reverse().find((r) => resultMode(r) === "normal");
  if (last && !last.success) {
    const near = last.status === "zeit" || last.status === "verloren" || (last.status === "versenkt" && last.turns >= last.turnsMax - 3);
    const sel: Selection = { shipClass: last.shipClass, theater: last.theater, mission: last.mission, difficulty: last.difficulty, mode: "normal" };
    if (near && ok(sel) && !wonSame(sel))
      return { ...sel, art: "knapp", grund: `Knapp gescheitert (${last.status === "zeit" ? "Zeit abgelaufen" : last.status === "verloren" ? "Versorger verloren" : `gesunken in Zug ${last.turns}`}): ${tag(R, sel)} – noch einmal!` };
  }
  const diff: Difficulty = results.filter((r) => r.success).length >= 3 || !u.difficulties.includes("leicht") ? "normal" : "leicht";
  const played = (pred: (r: FahrtErgebnis) => boolean) => results.some(pred);
  // 2. Neu freigeschaltet und noch nie gespielt (Schiff, Schauplatz, Mission)
  for (const ship of u.ships)
    if (!played((r) => r.shipClass === ship)) {
      const th = u.theaters.find((t) => ship !== "uboot" || u.ubootTheaters.includes(t)) ?? "sund";
      const m = (["durchbruch", ...u.missions] as MissionKey[]).find((x) => ok({ shipClass: ship, theater: th, mission: x, difficulty: diff }));
      if (m) return { shipClass: ship, theater: th, mission: m, difficulty: diff, mode: "normal", art: "neu", grund: `Neu freigeschaltet: ${R.classes[ship].name}.` };
    }
  for (const th of u.theaters)
    if (!played((r) => r.theater === th)) {
      const ship = u.ships.find((x) => x !== "uboot" || u.ubootTheaters.includes(th)) ?? "korvette";
      const m = (["durchbruch", "sperrlinie", ...u.missions] as MissionKey[]).find((x) => ok({ shipClass: ship, theater: th, mission: x, difficulty: diff }));
      if (m) return { shipClass: ship, theater: th, mission: m, difficulty: diff, mode: "normal", art: "neu", grund: `Neu freigeschaltet: ${R.theaters[th].name}.` };
    }
  for (const m of u.missions)
    if (!played((r) => r.mission === m))
      for (const ship of u.ships)
        for (const th of u.theaters) {
          const sel: Selection = { shipClass: ship, theater: th, mission: m, difficulty: diff, mode: "normal" };
          if (ok(sel)) return { ...sel, art: "neu", grund: `Neu freigeschaltet: ${R.missions[m].name}.` };
        }
  // 3. Noch nicht bestanden (Mission × Schauplatz × Schiff), zuerst die mit den wenigsten Versuchen
  const open: Selection[] = [];
  for (const ship of u.ships) for (const th of u.theaters) for (const m of u.missions) if (ok({ shipClass: ship, theater: th, mission: m, difficulty: diff }) && !wonSame({ shipClass: ship, theater: th, mission: m })) open.push({ shipClass: ship, theater: th, mission: m, difficulty: diff, mode: "normal" });
  const tries = (s: Selection) => results.filter((r) => r.shipClass === s.shipClass && r.theater === s.theater && r.mission === s.mission).length;
  const first = open.sort((a, b) => tries(a) - tries(b))[0];
  if (first) return { ...first, art: "offen", grund: `Noch nicht bestanden: ${tag(R, first)}.` };
  // 4. Alles bestanden: Schwierigkeit steigern, sonst Tagesfahrt
  const hard = u.difficulties.includes("schwer");
  if (hard) {
    for (const ship of u.ships)
      for (const th of u.theaters)
        for (const m of u.missions) {
          const sel: Selection = { shipClass: ship, theater: th, mission: m, difficulty: "schwer", mode: "normal" };
          if (ok(sel) && !results.some((r) => r.success && r.difficulty === "schwer" && r.shipClass === ship && r.theater === th && r.mission === m)) return { ...sel, art: "steigern", grund: `Alles auf Normal bestanden – jetzt Schwer: ${tag(R, sel)}.` };
        }
  }
  return { shipClass: "korvette", theater: "sund", mission: "durchbruch", difficulty: "normal", mode: "tagesfahrt", art: "tagesfahrt", grund: "Alles bestanden – die Tagesfahrt wartet (gleiche Lage für alle)." };
}
