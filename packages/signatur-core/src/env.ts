// Umwelt (Vorlage Abschnitt 4): Tag/Nacht und Wetter. Jede Fahrt hat einen Wetterplan mit höchstens zwei Wechseln;
// der Lagebrief nennt eine Vorhersage mit Unsicherheit (Zeitpunkt ungefähr, manchmal das falsche Wetter).
import type { Rng } from "./rng.ts";
import { chance, int, next, pick } from "./rng.ts";
import type { Rules } from "./rules.ts";
import type { Env, EnvPhase, GameState, Weather } from "./types.ts";

export const WEATHER_NAMES: Record<Weather, string> = {
  klar: "klar",
  dunst: "Dunst",
  seegang: "Seegang hoch",
  ducting: "Überreichweite",
};

export const WEATHER_EFFECTS: Record<Weather, string> = {
  klar: "keine Wirkung",
  dunst: "Sicht −1, IR −1",
  seegang: "Radar −1, Akustik −1, höchstens Marschfahrt",
  ducting: "Radarreichweiten +2 Hex für beide Seiten",
};

const WEATHERS: Weather[] = ["klar", "dunst", "seegang", "ducting"];

function weightedWeather(rng: Rng, w: Record<Weather, number>): Weather {
  const total = WEATHERS.reduce((s, k) => s + w[k], 0);
  let roll = next(rng) * total;
  for (const k of WEATHERS) {
    roll -= w[k];
    if (roll < 0) return k;
  }
  return "klar";
}

/** Wetterplan: Startlage plus 0–2 Wechsel (Wetter oder Tag/Nacht), jeweils ab einem Zug. */
export function makeEnvPlan(rng: Rng, R: Rules): EnvPhase[] {
  const W = R.weather;
  const first: EnvPhase = { from: 1, night: chance(rng, R.night.chance), weather: weightedWeather(rng, W.start) };
  const plan: EnvPhase[] = [first];
  const roll = next(rng);
  const n = roll < (W.changes[0] ?? 0) ? 0 : roll < (W.changes[0] ?? 0) + (W.changes[1] ?? 0) ? 1 : 2;
  const turns: number[] = [];
  while (turns.length < n) {
    const t = int(rng, W.changeFrom, W.changeTo);
    if (turns.every((x) => Math.abs(x - t) >= 2)) turns.push(t);
  }
  turns.sort((a, b) => a - b);
  for (const t of turns) {
    const prev = plan[plan.length - 1] as EnvPhase;
    if (chance(rng, W.dayNightShare)) plan.push({ from: t, night: !prev.night, weather: prev.weather });
    else plan.push({ from: t, night: prev.night, weather: pick(rng, WEATHERS.filter((w) => w !== prev.weather)) });
  }
  return plan;
}

export function envAt(plan: EnvPhase[], turn: number): Env {
  let cur = plan[0] as EnvPhase;
  for (const p of plan) if (p.from <= turn) cur = p;
  return { night: cur.night, weather: cur.weather };
}

export function envOf(s: Pick<GameState, "night" | "weather">): Env {
  return { night: s.night, weather: s.weather };
}

export function envLabel(e: Env): string {
  return `${e.night ? "Nacht" : "Tag"}, ${WEATHER_NAMES[e.weather]}`;
}

/** Zusätzliche Radarreichweite bei Überreichweite. */
export function radarRangeBonus(e: Env, R: Rules): number {
  return e.weather === "ducting" ? R.weather.ducting.radarRange : 0;
}

/** Vorhersage für den Lagebrief: Wechsel mit ungefährem Zeitpunkt, manchmal mit dem falschen Wetter. */
export function makeForecast(rng: Rng, plan: EnvPhase[], R: Rules): string[] {
  const W = R.weather;
  const first = plan[0] as EnvPhase;
  const out = [`Beim Auslaufen: ${envLabel(first)} (${WEATHER_EFFECTS[first.weather]}).`];
  for (let i = 1; i < plan.length; i++) {
    const p = plan[i] as EnvPhase;
    const prev = plan[i - 1] as EnvPhase;
    const lo = Math.max(2, p.from - int(rng, 0, W.forecastFuzz));
    const hi = Math.min(R.turns, lo + W.forecastFuzz);
    const when = `etwa Zug ${lo}–${hi}`;
    if (p.night !== prev.night) out.push(`${p.night ? "Dämmerung, dann Nacht" : "Morgengrauen, dann Tag"} ${when}.`);
    else {
      let what = WEATHER_NAMES[p.weather];
      if (chance(rng, W.forecastMiss)) {
        const other = pick(rng, WEATHERS.filter((w) => w !== p.weather && w !== prev.weather));
        what = `${WEATHER_NAMES[other]} oder ${WEATHER_NAMES[p.weather]}`;
      }
      out.push(`Wetterwechsel ${when}: ${what} erwartet.`);
    }
  }
  if (plan.length === 1) out.push("Kein Wechsel erwartet (Vorhersage nicht sicher).");
  else out.push("Vorhersage unsicher: Zeitpunkt kann um Züge abweichen.");
  return out;
}
