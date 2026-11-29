// Spielablauf: neue Fahrt anlegen und einen Zug auflösen. Reine Funktionen: Eingabe-Zustand bleibt unverändert,
// heraus kommt ein neuer Zustand. Reihenfolge je Zug: Brand löschen → Bordgeschütz → Hubschrauber → fahren (Minen) →
// Haken/Zuweisen brechen, Störsender → Gegner bewegt sich → Entdeckungswürfe → Kette → Waffen und Abwehr →
// Lagemeldungen → Umwelt des nächsten Zugs.
import type { Hex } from "./hex.ts";
import { bearing, key, neighbors, same } from "./hex.ts";
import type { Rng } from "./rng.ts";
import { chance, makeRng } from "./rng.ts";
import type { Rules } from "./rules.ts";
import { RULES } from "./rules.ts";
import { generateMap, isWater, terrain } from "./map.ts";
import { allowedSpeeds, kpCost, newShip, signatureParts, signatures } from "./ship.ts";
import { makeSides, placeThreats, threatList } from "./threats.ts";
import { briefing } from "./brief.ts";
import { envAt, envLabel, envOf, makeEnvPlan, makeForecast, WEATHER_EFFECTS } from "./env.ts";
import { hasEquip } from "./equipment.ts";
import type { TargetInfo } from "./detection.ts";
import { rollUnit } from "./detection.ts";
import type { ChainResult } from "./chain.ts";
import { advanceChain, afterLaunch, courseChange, playerBreaks, shooters } from "./chain.ts";
import { applyDamage } from "./defense.ts";
import { fireGun, fisherReport, gunTargets, jamChains, launchHeli, rollMines, sideViews, threatSnapshot } from "./actions.ts";
import { gatherIntel } from "./view.ts";
import { fire } from "./attacks.ts";
import type { EnemyController } from "./enemy.ts";
import { applyEnemyOrders, enemyView, prepareEnemies } from "./enemy.ts";
import { enemyAI } from "./enemy-ai.ts";
import { batteryAfter, crossesLayer, fireOwnTorpedo, isSub, orderDepth, subSteps, validateSubOrders } from "./sub.ts";
import { damageEscort, escortSignatureParts, moveEscort } from "./escort.ts";
import { finishIndex, quietTurn, turnsOf } from "./mission.ts";
import { moveCover } from "./cover.ts";
import { applyCarry, newScenario, type Carry } from "./scenario.ts";
import { threatName } from "./units.ts";
import type { AttackRecord, ContactRecord, Depth, Difficulty, GameState, Message, MissionKey, Orders, ShipClass, TheaterKey, TurnRecord } from "./types.ts";

export interface NewGameOptions {
  seed: string;
  difficulty: Difficulty;
  shipClass: ShipClass;
  mission?: MissionKey; // Stufe 3, fehlt: Durchbruch
  theater?: TheaterKey; // Stufe 3, fehlt: Sund
  carry?: Carry; // Feldzug: Schaden, Vorräte, Ausrüstung
  daily?: string; // Tagesfahrt: Datum
}

/** Neue Fahrt. Sund/Durchbruch mit Korvette oder Fregatte entsteht wie in Stufe 2 (gleicher Seed = gleiche Karte). */
export function newGame(opts: NewGameOptions, R: Rules = RULES): GameState {
  const legacy = (opts.theater ?? "sund") === "sund" && (opts.mission ?? "durchbruch") === "durchbruch" && opts.shipClass !== "uboot";
  if (!legacy) return newScenario(opts, R);
  const s = legacyGame(opts, R);
  applyCarry(s, opts.carry, R);
  if (opts.daily) s.daily = opts.daily;
  return s;
}

function legacyGame(opts: NewGameOptions, R: Rules): GameState {
  const rng = makeRng(`${opts.seed}`);
  const map = generateMap(rng, R);
  const envPlan = makeEnvPlan(rng, R);
  const env = envAt(envPlan, 1);
  const threats = placeThreats(rng, map, threatList(rng, opts.difficulty, R), R);
  const brief = briefing(rng, map, threats, opts.difficulty, R);
  const forecast = makeForecast(rng, envPlan, R);
  return {
    version: R.version,
    seed: opts.seed,
    difficulty: opts.difficulty,
    rng: rng.state,
    turn: 1,
    map,
    night: env.night,
    weather: env.weather,
    envPlan,
    forecast,
    ship: newShip(opts.shipClass, map.start, R),
    threats,
    sides: makeSides(threats),
    status: "laufend",
    log: [],
    messages: [{ turn: 0, level: "info", text: "Leinen los. Lagebrief beachten: Marken zeigen nur vermutete Orte, und nicht jede Angabe stimmt." }],
    marks: brief.marks,
    bearings: [],
    brief: brief.text,
    briefErrors: brief.errors,
    equipped: false,
    mission: "durchbruch",
    theater: "sund",
    turns: R.turns,
    escort: null,
    cover: null,
  };
}

export function threshold(s: GameState, R: Rules = RULES): number {
  return R.threshold[s.difficulty];
}

/** Höchstzahl Hex für einen Weg: Äußerste Fahrt nur im Tiefwasser (sonst höchstens Marschfahrt). */
export function pathLimit(s: GameState, path: Hex[], speed: Orders["speed"], R: Rules = RULES): number {
  const steps = R.speeds[speed];
  if (!R.shallowLimit || steps <= R.speeds.marsch) return steps;
  return path.every((h) => terrain(s.map, h) === "tief") ? steps : R.speeds.marsch;
}

/** Alle erreichbaren Felder mit je einem kürzesten gültigen Weg (ohne Startfeld). */
export function movePaths(s: GameState, speed: Orders["speed"], R: Rules = RULES, depth?: Depth): Map<string, Hex[]> {
  const out = new Map<string, Hex[]>();
  const sub = isSub(s.ship);
  const d = depth ?? s.ship.depth;
  const max = sub ? subSteps(s.ship, { path: [], speed, depth: d } as unknown as Orders, R) : R.speeds[speed];
  const walk = (path: Hex[]) => {
    const at = path.length ? (path[path.length - 1] as Hex) : s.ship.pos;
    if (path.length) {
      const k = key(at);
      const old = out.get(k);
      if (path.length <= pathLimit(s, path, speed, R) && (!old || old.length > path.length)) out.set(k, path);
    }
    if (path.length >= max) return;
    for (const n of neighbors(at)) {
      if (!isWater(s.map, n) || same(n, s.ship.pos) || path.some((p) => same(p, n))) continue;
      if (sub && d === "tief" && terrain(s.map, n) !== "tief" && terrain(s.map, n) !== "eng") continue;
      walk([...path, n]);
    }
  };
  walk([]);
  return out;
}

/** Erreichbare Felder für eine Fahrstufe (ohne Startfeld). */
export function reachable(s: GameState, speed: Orders["speed"], R: Rules = RULES, depth?: Depth): Hex[] {
  return [...movePaths(s, speed, R, depth).values()].map((p) => p[p.length - 1] as Hex);
}

/** Kürzester gültiger Weg zu einem erreichbaren Feld (ohne Startfeld). */
export function planPath(s: GameState, goal: Hex, speed: Orders["speed"], R: Rules = RULES, depth?: Depth): Hex[] | null {
  return movePaths(s, speed, R, depth).get(key(goal)) ?? null;
}

export function validateOrders(s: GameState, o: Orders, R: Rules = RULES): string | null {
  if (s.status !== "laufend") return "Die Fahrt ist beendet.";
  if (!allowedSpeeds(s.ship, R, envOf(s)).includes(o.speed))
    return s.weather === "seegang" ? "Hoher Seegang: höchstens Marschfahrt." : "Schwer beschädigt: nur Schleichfahrt möglich.";
  if (o.path.length > R.speeds[o.speed]) return "Weg zu lang für diese Fahrstufe.";
  if (s.escort && s.objective?.shipArrived && o.path.length) return "Am Ziel: warte auf den Versorger.";
  if (o.path.length > pathLimit(s, o.path, o.speed, R)) return "Äußerste Fahrt nur im Tiefwasser.";
  let prev = s.ship.pos;
  for (const h of o.path) {
    if (!isWater(s.map, h)) return "Der Weg führt über Land.";
    if (!neighbors(prev).some((n) => same(n, h))) return "Der Weg ist nicht zusammenhängend.";
    prev = h;
  }
  if (kpCost(o, R) > R.classes[s.ship.cls].kp) return "Nicht genug Kommandopunkte.";
  if (isSub(s.ship)) {
    const e = validateSubOrders(s, o, R);
    if (e) return e;
  } else if (o.depth || o.snorkel || o.torpedoTarget) return "Tiefe, Schnorcheln und Torpedo gibt es nur auf dem U-Boot.";
  if (o.fightFire && !s.ship.fire) return "Kein Feuer an Bord.";
  if (o.degauss && !hasEquip(s.ship, "entmag")) return "Entmagnetisierung braucht die Entmagnetisierungsanlage.";
  if (o.jam && !hasEquip(s.ship, "stoer")) return "Stören braucht den Störsender.";
  if (o.heli && (!hasEquip(s.ship, "heli") || s.ship.heliUsed)) return "Kein Bordhubschrauber mehr verfügbar.";
  if (o.gunTarget && !gunTargets(s, R).some((m) => m.id === o.gunTarget)) return "Kein Ziel für das Bordgeschütz in Reichweite.";
  return null;
}

function contactEvent(c: ContactRecord): string {
  const extra = c.reported ? (c.falseReport ? ` – meldet falschen Ort ${c.reported.c},${c.reported.r}` : " – meldet richtigen Ort") : "";
  return `${threatName(c)}: ${c.causes.join(", ")} → braucht ${c.need}, gewürfelt ${c.roll}${c.hit ? " – KONTAKT" : ""}${c.hit ? extra : ""}`;
}

function finish(s: GameState, record: TurnRecord, messages: Message[], rng: Rng): GameState {
  const snap = threatSnapshot(s.threats);
  record.threatPos = snap.pos;
  record.alive = snap.alive;
  record.views = sideViews(s.sides);
  if (isSub(s.ship)) {
    record.depth = s.ship.depth;
    record.battery = s.ship.battery;
  }
  if (s.escort) record.escort = { pos: s.escort.pos, hull: s.escort.hull };
  for (const side of s.sides) record.chains[side.id] = side.chain;
  s.log.push(record);
  s.messages.push(...messages);
  s.rng = rng.state;
  return s;
}

function end(s: GameState, status: GameState["status"], text: string, record: TurnRecord, messages: Message[], rng: Rng): GameState {
  s.status = status;
  record.events.push(text);
  messages.push({ turn: s.turn, level: status === "durchbruch" ? "info" : "gefahr", text });
  if (s.objective && status === "durchbruch") s.objective.phase = "fertig";
  return finish(s, record, messages, rng);
}

const SUCCESS: Partial<Record<MissionKey, string>> = {
  durchbruch: "Durchbruch! Der Ausgang liegt hinter dir.",
  minenluecke: "Durch die Minenlücke – Durchbruch geschafft.",
  sperrlinie: "Die Sperrlinie liegt hinter dir.",
  lauschposten: "Zurück vom Lauschposten – Auftrag erfüllt.",
  abfangen: "Abgesetzt nach dem Angriff – Auftrag erfüllt.",
};

/** Einen Zug auflösen. `enemy` ersetzt die eingebaute Gegner-KI (z. B. ein menschlicher Gegner). */
export function resolveTurn(input: GameState, orders: Orders, R: Rules = RULES, enemy: EnemyController = enemyAI): GameState {
  const err = validateOrders(input, orders, R);
  if (err) throw new Error(err);
  const s: GameState = structuredClone(input);
  const o: Orders = structuredClone(orders);
  const rng: Rng = { state: s.rng };
  const ship = s.ship;
  const turn = s.turn;
  const env = envOf(s);
  const sub = isSub(ship);
  const depthBefore: Depth | undefined = ship.depth;
  const depth: Depth | undefined = sub ? orderDepth(ship, o) : undefined;
  const layerCross = sub && crossesLayer(depthBefore ?? "sehrohr", depth ?? "sehrohr", !!s.layer);
  const mission = s.mission ?? "durchbruch";
  const events: string[] = [];
  const messages: Message[] = [];
  const from = ship.pos;
  const parts = signatureParts(ship, o, env, R);
  const sigs = signatures(ship, o, env, R);
  const record: TurnRecord = { turn, from, to: from, orders: o, sigs, contacts: [], chains: {}, events, attacks: [], env, mines: [], views: {}, threatPos: {}, alive: {} };
  if (o.fightFire) {
    ship.fire = false;
    events.push("Brand gelöscht.");
    messages.push({ turn, level: "info", text: "Brand gelöscht." });
  }
  if (o.gunTarget) {
    const g = fireGun(rng, s, o, R);
    if (g) {
      record.attacks.push(g.attack);
      events.push(...g.attack.lines);
      messages.push(...g.messages);
    }
  }
  if (o.torpedoTarget) {
    const t = fireOwnTorpedo(rng, s, o, R);
    record.attacks.push(t.attack);
    events.push(...t.attack.lines);
    messages.push(...t.messages);
    if (t.target?.variant === "geleitzug" && !t.target.alive && s.objective) {
      s.objective.convoyHit = true;
      messages.push({ turn, level: "info", text: "Geleitzug getroffen! Jetzt absetzen: Nord- oder Südrand." });
    }
    revealTo(s, from, turn, R, { sub, depth });
  }
  const heliMarks = o.heli ? launchHeli(s, R) : null;
  if (heliMarks) {
    events.push(...heliMarks.messages.map((m) => m.text));
    messages.push(...heliMarks.messages);
  }

  // Fahren; am Zielfeld der Mission endet der Weg. Minen würfeln bei Einfahrt.
  let path = o.path;
  const exitAt = finishIndex(s, path);
  if (exitAt >= 0) path = path.slice(0, exitAt + 1);
  const to = path.length ? (path[path.length - 1] as Hex) : from;
  record.to = to;
  const change = courseChange(ship.heading, from, to, ship.track.length > 1);
  if (!same(from, to)) ship.heading = bearing(from, to);
  ship.pos = to;
  ship.track.push(...path);
  if (sub) {
    ship.battery = batteryAfter(ship, o, R);
    ship.depth = depth;
    if (depth !== depthBefore) events.push(`Tiefe: ${depthBefore} → ${depth}${layerCross ? " (durch die Sprungschicht)" : ""}.`);
  }
  record.mines = rollMines(rng, s, path, sigs, R);
  mineHits(s, record, messages, sub, R);
  if (ship.hull <= 0) return end(s, "versenkt", "Das Schiff sinkt. Fahrt beendet.", record, messages, rng);
  if (exitAt >= 0) {
    if (mission === "geleit" && s.objective) {
      if (!s.objective.shipArrived) messages.push({ turn, level: "info", text: "Am Nordrand. Warte auf den Versorger." });
      s.objective.shipArrived = true;
    } else return end(s, "durchbruch", SUCCESS[mission] ?? "Auftrag erfüllt.", record, messages, rng);
  }

  // Eingriffe des Spielers gegen bestehende Ketten
  for (const side of s.sides) {
    for (const e of playerBreaks(side, path.length, change, o.emission === "still", R)) {
      events.push(e);
      if (side.id === "kueste") messages.push({ turn, level: "info", text: e });
    }
  }
  const jamming = o.jam && hasEquip(ship, "stoer");
  if (jamming) {
    const ev = jamChains(s, env, R);
    events.push(...ev);
    for (const e of ev) messages.push({ turn, level: "info", text: e });
  }

  // Gegenseite entscheidet (nur mit gegnerischem Wissen), Deckung zieht, Versorger folgt.
  if (s.cover) s.cover = moveCover(s.cover, s.map);
  prepareEnemies(s, R);
  const eo = enemy(enemyView(s, R), rng, R);
  applyEnemyOrders(s, eo, R);
  record.enemy = { activeSonar: [...eo.activeSonar], holdFire: [...eo.holdFire], sensorsOff: [...eo.sensorsOff] };
  for (const id of eo.activeSonar) {
    const t = s.threats.find((x) => x.id === id);
    if (t?.activeSonar) events.push(`${threatName(t)} sendet aktiv.`);
  }
  const escortPath = s.escort ? moveEscort(s, R) : [];
  if (s.escort && escortPath.length) {
    const em = rollMines(rng, s, escortPath, escortSignatureValues(s, env, R), R);
    for (const m of em) {
      record.mines.push(m);
      if (m.hit && s.escort) {
        damageEscort(s.escort, R.damage.mine, 1);
        messages.push({ turn, level: "gefahr", text: "MINE! Der Versorger ist getroffen." });
      }
    }
  }

  // Entdeckungswürfe: Schiff, Versorger und (offene See) Frachter als mögliche Ziele
  const targets: TargetInfo[] = [{ kind: "schiff", parts, heading: ship.heading, hexes: path.length ? path : [from] }];
  if (s.escort && s.escort.hull > 0) targets.push({ kind: "versorger", parts: escortSignatureParts(s.escort, env, R), heading: s.escort.heading, hexes: escortPath.length ? escortPath : [s.escort.pos] });
  if (s.cover) for (const f of s.cover.freighters) targets.push({ kind: "frachter", parts: freighterParts(R), heading: f.dc > 0 ? 90 : 270, hexes: [f.pos] });
  const ctx = { env, sub, depth, layer: !!s.layer, open: s.theater === "offen", cover: s.cover ?? null, jammed: !!jamming, emission: o.emission };
  const contacts: ContactRecord[] = [];
  for (const t of s.threats) {
    const c = rollUnit(rng, s.map, t, targets, turn, threshold(s, R), R, ctx);
    if (!c) continue;
    if (c.target === "frachter" && c.hit && !chance(rng, R.open.decoyTrack)) {
      c.hit = false;
      c.causes.push("als Handelsschiff erkannt");
    }
    fisherReport(rng, s, c, R);
    contacts.push(c);
    events.push(contactEvent(c));
  }
  record.contacts = contacts;

  // Kette und Waffen
  const results: Record<string, ChainResult> = {};
  for (const side of s.sides) {
    const res = advanceChain(side, contacts, s.threats, ship.pos, turn, R, { sub, depth });
    results[side.id] = res;
    events.push(...res.events.map((e) => `${side.id === "kueste" ? "Küste" : "U-Boot"}: ${e}`));
    if (res.launch) {
      const att = fire(rng, s, res.launch, res.where, o, R, { sub, depth, layerCross });
      record.attacks.push(att);
      messages.push({ turn, level: "gefahr", text: att.lines[0] as string });
      for (const l of att.lines.slice(1)) messages.push({ turn, level: att.hits ? "gefahr" : "info", text: l });
      afterLaunch(side, R);
    }
  }
  if (ship.hull <= 0) {
    s.status = "versenkt";
    events.push("Schiff gesunken.");
    messages.push({ turn, level: "gefahr", text: "Das Schiff sinkt. Fahrt beendet." });
  } else if (s.escort && s.escort.hull <= 0) {
    s.status = "verloren";
    events.push("Versorger gesunken.");
    messages.push({ turn, level: "gefahr", text: "Der Versorger sinkt. Auftrag gescheitert." });
  }
  const intel = gatherIntel(rng, { ...s, log: [...s.log, record] }, contacts, results, R);
  s.bearings = [...s.bearings.filter((b) => b.turn >= turn - 2), ...intel.bearings];
  s.marks = [
    ...s.marks.filter((m) => m.source === "lagebrief" || m.source === "mine" || m.source === "heli" || m.source === "ziel"),
    ...(heliMarks?.marks ?? []),
    ...intel.marks,
  ];
  record.sightings = [...new Set([...(heliMarks?.marks ?? []), ...intel.marks].map((m) => m.threatId).filter((x): x is string => !!x))];
  messages.push(...intel.messages);
  if (s.status === "laufend") missionAfterTurn(s, path.length > 0, o, contacts, messages, R);
  if (!messages.length) messages.push({ turn, level: "info", text: "Ruhige Lage. Keine Meldungen." });
  finish(s, record, messages, rng);
  if (s.status === "laufend" && turn >= turnsOf(s, R)) {
    s.status = "zeit";
    s.messages.push({ turn, level: "gefahr", text: "Zeit abgelaufen – der Auftrag ist gescheitert." });
  }
  if (s.status === "laufend") {
    s.turn = turn + 1;
    const nextEnv = envAt(s.envPlan, s.turn);
    if (nextEnv.night !== s.night || nextEnv.weather !== s.weather) {
      const what = nextEnv.night !== s.night ? (nextEnv.night ? "Es wird Nacht" : "Es wird Tag") : `Wetterwechsel: ${envLabel(nextEnv)}`;
      s.messages.push({ turn, level: "vorsicht", text: `${what} (ab Zug ${s.turn}: ${WEATHER_EFFECTS[nextEnv.weather]}${nextEnv.night ? ", Nacht: Sicht −2" : ""}).` });
    }
    s.night = nextEnv.night;
    s.weather = nextEnv.weather;
  }
  return s;
}

function mineHits(s: GameState, record: TurnRecord, messages: Message[], sub: boolean, R: Rules): void {
  for (const m of record.mines) {
    record.events.push(`Minenfeld bei ${m.at.c},${m.at.r}: ${m.sig === "magnetik" ? "Magnetik" : "Akustik"} ${m.value} → braucht ${m.need}, gewürfelt ${m.roll}${m.hit ? " – TREFFER" : ""}`);
    if (!m.hit) continue;
    applyDamage(s.ship, sub ? R.sub.damage.mine : R.damage.mine, 1);
    record.attacks.push({ turn: s.turn, by: m.threatId, kind: "mine", count: 1, hits: 1, lines: ["MINE! Treffer im Flachwasser."] });
    messages.push({ turn: s.turn, level: "gefahr", text: "MINE! Treffer im Flachwasser – Feuer an Bord." });
    s.marks.push({ id: `mine-${m.threatId}-${s.turn}`, kind: "minenfeld", label: "Minen!", pos: m.at, source: "mine", turn: s.turn });
  }
}

function escortSignatureValues(s: GameState, env: ReturnType<typeof envOf>, R: Rules) {
  const p = escortSignatureParts(s.escort as NonNullable<GameState["escort"]>, env, R);
  return { radar: p.radar.value, ir: p.ir.value, akustik: p.akustik.value, magnetik: p.magnetik.value, sicht: p.sicht.value, abstrahlung: p.abstrahlung.value };
}

function freighterParts(R: Rules): TargetInfo["parts"] {
  const p = (v: number) => ({ base: v, mods: [], weather: 0, envMods: [], value: v });
  return { radar: p(5), ir: p(4), akustik: p(5), magnetik: p(5), sicht: p(5), abstrahlung: p(R.emission.begrenzt.abstrahlung) };
}

/** Eigener Torpedoabschuss verrät den Ort: die Küste kennt ihn sofort (Kette mindestens 2, mit Schütze 3). */
function revealTo(s: GameState, at: Hex, turn: number, R: Rules, ctx: { sub: boolean; depth?: Depth }): void {
  const side = s.sides.find((x) => x.id === "kueste");
  if (!side) return;
  side.track = at;
  side.fixes = [...(side.fixes ?? []), { pos: at, turn }].slice(-4);
  side.chain = Math.max(side.chain, 2);
  if (shooters(side, s.threats, R, ctx).length) {
    side.chain = Math.max(side.chain, 3);
    side.report = { pos: at, turn };
  }
  side.maxChain = Math.max(side.maxChain, side.chain);
}

/** Missionsfortschritt am Ende des Zugs: Lauschposten, Treffpunkt, Abschütteln, Geleit. */
function missionAfterTurn(s: GameState, moved: boolean, o: Orders, contacts: ContactRecord[], messages: Message[], R: Rules): void {
  const ob = s.objective;
  if (!ob) return;
  const turn = s.turn;
  if (ob.mission === "lauschposten" && ob.phase !== "zurueck") {
    if (ob.target && same(s.ship.pos, ob.target)) ob.phase = "lauschen";
    if (quietTurn(s, moved, o.emission === "still", s.ship.depth === "aufgetaucht")) {
      ob.quiet++;
      messages.push({ turn, level: "info", text: `Lauschposten: ${ob.quiet} von ${ob.quietNeed} stillen Zügen.` });
      if (ob.quiet >= ob.quietNeed) {
        ob.phase = "zurueck";
        messages.push({ turn, level: "info", text: "Genug gehört. Zurück zum Südrand!" });
      }
    }
  }
  if (ob.mission === "treffpunkt" && ob.target && ob.meetTurn !== null && turn >= ob.meetTurn && same(s.ship.pos, ob.target)) {
    const seen = contacts.some((c) => c.hit && c.target !== "frachter");
    if (seen) messages.push({ turn, level: "vorsicht", text: "Treffpunkt: du wirst erfasst – der Versorger dreht ab und versucht es im nächsten Zug." });
    else {
      ob.met = true;
      s.status = "durchbruch";
      ob.phase = "fertig";
      messages.push({ turn, level: "info", text: "Treffpunkt: Übergabe ungesehen gelungen – Auftrag erfüllt." });
    }
  }
  if (ob.mission === "abschuetteln") {
    ob.zeroTurns = s.sides.every((x) => x.chain === 0) ? ob.zeroTurns + 1 : 0;
    if (ob.zeroTurns >= R.missions.abschuetteln.zeroNeed) {
      s.status = "durchbruch";
      ob.phase = "fertig";
      messages.push({ turn, level: "info", text: "Abgeschüttelt: niemand verfolgt dich mehr – Auftrag erfüllt." });
    }
  }
  if (ob.mission === "geleit" && ob.shipArrived && s.escort?.arrived) {
    s.status = "durchbruch";
    ob.phase = "fertig";
    messages.push({ turn, level: "info", text: "Geleit erfüllt: Schiff und Versorger sind durch." });
  }
}

export type { AttackRecord };
