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
import { advanceChain, afterLaunch, courseChange, playerBreaks } from "./chain.ts";
import { fireGun, fisherReport, gunTargets, jamChains, launchHeli, rollMines, sideViews, threatSnapshot } from "./actions.ts";
import { gatherIntel } from "./view.ts";
import { chainJump, escortSignatureValues, freighterParts, mineHits, missionAfterTurn, revealTo, tag } from "./turn.ts";
import { fire } from "./attacks.ts";
import type { EnemyController } from "./enemy.ts";
import { applyEnemyOrders, enemyView, prepareEnemies } from "./enemy.ts";
import { enemyAI } from "./enemy-ai.ts";
import { batteryAfter, crossesLayer, fireOwnTorpedo, isSub, orderDepth, subSteps, validateSubOrders } from "./sub.ts";
import { damageEscort, escortSignatureParts, moveEscort } from "./escort.ts";
import { finishIndex, turnsOf } from "./mission.ts";
import { moveCover } from "./cover.ts";
import { applyCarry, newScenario, type Carry } from "./scenario.ts";
import { threatName } from "./units.ts";
import { planEvents } from "./events-plan.ts";
import { announceAtStart, eventsAfterMove, eventsEndOfTurn } from "./events.ts";
import { orderMessage } from "./order.ts";
import { fireWaffe, validateWaffe } from "./waffen.ts";
import { eigeneMinen, ersatzStarten, positionen } from "./waffen-gegner.ts";
import type { AttackRecord, ContactRecord, Depth, Difficulty, GameMode, GameState, Message, MissionKey, Orders, ShipClass, TheaterKey, TurnRecord } from "./types.ts";

export interface NewGameOptions {
  seed: string;
  difficulty: Difficulty;
  shipClass: ShipClass;
  mission?: MissionKey; // Stufe 3, fehlt: Durchbruch
  theater?: TheaterKey; // Stufe 3, fehlt: Sund
  carry?: Carry; // Feldzug: Schaden, Vorräte, Ausrüstung
  daily?: string; // Tagesfahrt: Datum
  mode?: GameMode; // 0.6.0: „schnell“ = Schnellfahrt (7 × 11, 8–10 Züge, 3–4 Bedrohungen)
  intro?: boolean; // 0.6.0: Einführung (keine Auszeichnungen/Statistik, aber erste Fahrt der Laufbahn)
  ereignisse?: boolean; // 0.6.0: Ereignisse und Einsatzbefehl-Meldung (Standard aus: alte Fahrten bleiben nachspielbar)
}

/** Neue Fahrt. Sund/Durchbruch mit Korvette oder Fregatte entsteht wie in Stufe 2 (gleicher Seed = gleiche Karte). */
export function newGame(opts: NewGameOptions, R: Rules = RULES): GameState {
  const legacy = !opts.mode && (opts.theater ?? "sund") === "sund" && (opts.mission ?? "durchbruch") === "durchbruch" && opts.shipClass !== "uboot";
  let s: GameState;
  if (!legacy) s = newScenario(opts, R);
  else {
    s = legacyGame(opts, R);
    applyCarry(s, opts.carry, R);
    if (opts.daily) s.daily = opts.daily;
  }
  if (opts.intro) s.intro = true;
  if (opts.ereignisse) {
    planEvents(s, R);
    s.messages.push(orderMessage(s, R));
    announceAtStart(s, R);
  }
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

/** Entdeckungsschwelle: Schwierigkeit, Stufe 3 dazu Aufschläge je Mission, Schauplatz und U-Boot. */
export function threshold(s: GameState, R: Rules = RULES): number {
  const M = R.thresholdMod;
  const mission = s.mission ?? "durchbruch";
  const theater = s.theater ?? "sund";
  const sub = s.ship.cls === "uboot";
  let t = R.threshold[s.difficulty] + M.mission[mission] + M.theater[theater] + (sub ? M.uboot + M.ubootTheater[theater] : 0);
  if (s.mode === "schnell") t += R.schnell.thresholdMod + R.schnell.missionMod[mission] + R.schnell.theaterMod[theater] + (sub ? 0 : R.schnell.difficultyMod[s.difficulty]);
  for (const x of M.special) if ((!x.cls || x.cls === (sub ? "uboot" : "schiff")) && (!x.theater || x.theater === theater) && (!x.mission || x.mission === mission) && (!x.difficulty || x.difficulty === s.difficulty)) t += x.mod;
  return t;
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
    return s.ship.ausfall?.art === "fahrt" && o.speed === "aeusserste" ? "Maschinenschaden: höchstens Marschfahrt." : s.weather === "seegang" ? "Hoher Seegang: höchstens Marschfahrt." : "Schwer beschädigt: nur Schleichfahrt möglich.";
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
  if (o.repair && !s.ship.ausfall) return "Nichts zu reparieren.";
  if (s.ship.ausfall?.art === "radar" && o.emission === "frei") return "Radar ausgefallen: Abstrahlung höchstens begrenzt.";
  if (o.degauss && !hasEquip(s.ship, "entmag")) return "Entmagnetisierung braucht die Entmagnetisierungsanlage.";
  if (o.jam && !hasEquip(s.ship, "stoer")) return "Stören braucht den Störsender.";
  if (o.heli && (!hasEquip(s.ship, "heli") || s.ship.heliUsed)) return "Kein Bordhubschrauber mehr verfügbar.";
  if (o.gunTarget && !gunTargets(s, R).some((m) => m.id === o.gunTarget)) return "Kein Ziel für das Bordgeschütz in Reichweite.";
  return validateWaffe(s, o, R);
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
  durchbruch: "Durchbruch! Der Sund liegt hinter dir.",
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
      tag(g.messages, { art: "eigener_schuss", zug: turn, quelle: "Bordgeschütz", ok: g.attack.hits > 0 });
      messages.push(...g.messages);
    }
  }
  if (o.torpedoTarget) {
    const t = fireOwnTorpedo(rng, s, o, R);
    record.attacks.push(t.attack);
    events.push(...t.attack.lines);
    tag(t.messages, { art: "eigener_schuss", zug: turn, quelle: "Torpedo", ok: t.attack.hits > 0 });
    messages.push(...t.messages);
    if (t.target?.variant === "geleitzug" && !t.target.alive && s.objective) {
      s.objective.convoyHit = true;
      messages.push({ turn, level: "info", text: "Geleitzug getroffen! Jetzt absetzen: Nord- oder Südrand.", event: { art: "auftrag", zug: turn } });
    }
    revealTo(s, from, turn, R, { sub, depth });
  }
  const wf = o.waffe ? fireWaffe(rng, s, o, R, { sub, depth }) : null;
  if (wf) {
    record.attacks.push(wf.attack);
    record.waffen = [wf.record];
    events.push(...wf.attack.lines);
    messages.push(...wf.messages);
  }
  const heliMarks = o.heli ? launchHeli(s, R) : null;
  if (heliMarks) {
    events.push(...heliMarks.messages.map((m) => m.text));
    tag(heliMarks.messages, { art: "sichtung", zug: turn, quelle: "Bordhubschrauber" });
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
  if (ship.hull <= 0) {
    const r = end(s, "versenkt", "Das Schiff sinkt. Fahrt beendet.", record, messages, rng);
    const m = r.messages[r.messages.length - 1];
    if (m) m.event = { art: "mine", zug: turn, quelle: "Minenfeld", ok: false };
    return r;
  }
  if (exitAt >= 0) {
    if (mission === "geleit" && s.objective) {
      if (!s.objective.shipArrived) messages.push({ turn, level: "info", text: "Am Nordrand. Warte auf den Versorger.", event: { art: "auftrag", zug: turn } });
      s.objective.shipArrived = true;
    } else return end(s, "durchbruch", SUCCESS[mission] ?? "Auftrag erfüllt.", record, messages, rng);
  }

  eventsAfterMove(s, to, path.length, parts, sigs, R);

  // Eingriffe des Spielers gegen bestehende Ketten
  for (const side of s.sides) {
    for (const e of playerBreaks(side, path.length, change, o.emission === "still", R)) {
      events.push(e);
      if (side.id === "kueste") messages.push({ turn, level: "info", text: e, event: { art: "kette", zug: turn, kette: side.chain } });
    }
  }
  const jamming = o.jam && hasEquip(ship, "stoer");
  if (jamming) {
    const ev = jamChains(s, env, R);
    events.push(...ev);
    for (const e of ev) messages.push({ turn, level: "info", text: e, event: { art: "kette", zug: turn, quelle: "Störsender", kette: Number(/auf (\d)/.exec(e)?.[1] ?? 0) } });
  }

  // Gegenseite entscheidet (nur mit gegnerischem Wissen), Deckung zieht, Versorger folgt.
  if (s.cover) s.cover = moveCover(s.cover, s.map);
  ersatzStarten(s, R);
  prepareEnemies(s, R);
  const before = positionen(s);
  const eo = enemy(enemyView(s, R), rng, R);
  applyEnemyOrders(s, eo, R);
  const em0 = eigeneMinen(rng, s, before, R, { sub, depth });
  if (em0.records.length) {
    record.waffen = [...(record.waffen ?? []), ...em0.records];
    record.attacks.push(...em0.attacks);
    events.push(...em0.attacks.flatMap((a) => a.lines));
    messages.push(...em0.messages);
  }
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
        record.attacks.push({ turn, by: m.threatId, kind: "mine", target: "versorger", count: 1, hits: 1, lines: ["MINE! Der Versorger ist getroffen."], detail: { anzahl: 1, treffer: 1, schaden: R.damage.mine, ziel: "versorger" } });
        messages.push({ turn, level: "gefahr", text: "MINE! Der Versorger ist getroffen.", event: { art: "mine", zug: turn, quelle: "Versorger", hex: m.at, ok: false } });
      }
    }
  }

  // Entdeckungswürfe: Schiff, Versorger und (offene See) Frachter als mögliche Ziele
  const targets: TargetInfo[] = [{ kind: "schiff", parts, heading: ship.heading, hexes: path.length ? path : [from] }];
  if (s.escort && s.escort.hull > 0) targets.push({ kind: "versorger", parts: escortSignatureParts(s.escort, env, R), heading: s.escort.heading, hexes: escortPath.length ? escortPath : [s.escort.pos] });
  if (s.cover) for (const f of s.cover.freighters) targets.push({ kind: "frachter", parts: freighterParts(R), heading: f.dc > 0 ? 90 : 270, hexes: [f.pos] });
  const ctx = { env, sub, depth, layer: !!s.layer, open: s.theater === "offen", cover: s.cover ?? null, jammed: !!jamming, emission: o.emission, datumSides: s.sides.filter((x) => (x.fixes ?? []).some((f) => turn - f.turn <= 2)).map((x) => x.id) };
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
    const jump = chainJump(side, res.from, res.to, contacts, s.threats, turn, R);
    if (jump) messages.push(jump);
    events.push(...res.events.map((e) => `${side.id === "kueste" ? "Küste" : "U-Boot"}: ${e}`));
    if (res.launch) {
      const att = fire(rng, s, res.launch, res.where, o, R, { sub, depth, layerCross });
      record.attacks.push(att);
      messages.push({
        turn,
        level: "gefahr",
        text: att.lines[0] as string,
        event: { art: att.kind === "torpedo" ? "torpedo" : "anflug", zug: turn, quelle: threatName(res.launch), peilung: bearing(ship.pos, res.launch.pos), ok: att.hits === 0 },
      });
      const ev = { art: att.kind === "torpedo" ? ("torpedo" as const) : ("anflug" as const), zug: turn, quelle: threatName(res.launch), ok: att.hits === 0 };
      for (const l of att.lines.slice(1)) messages.push({ turn, level: att.hits ? "gefahr" : "info", text: l, event: { ...ev } });
      afterLaunch(side, R);
    }
  }
  if (ship.hull <= 0) {
    s.status = "versenkt";
    events.push("Schiff gesunken.");
    const last = [...record.attacks].reverse().find((a) => a.hits > 0 && a.by !== "spieler");
    const by = last ? s.threats.find((t) => t.id === last.by) : undefined;
    messages.push({ turn, level: "gefahr", text: "Das Schiff sinkt. Fahrt beendet.", event: { art: last?.kind === "torpedo" ? "torpedo" : last?.kind === "mine" ? "mine" : "anflug", zug: turn, ...(by ? { quelle: threatName(by) } : {}), ok: false } });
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
  // eigene Aufklärung (Radar, Ausguck, Sehrohr, Sonar, Hubschrauber) – gehörtes Aktivsonar des Gegners zählt nicht (0.6.0)
  record.sightings = [...new Set([...(heliMarks?.marks ?? []), ...intel.marks].filter((m) => !m.id.startsWith("aktivsonar-")).map((m) => m.threatId).filter((x): x is string => !!x))];
  messages.push(...intel.messages);
  if (s.status === "laufend") {
    const before = messages.length;
    missionAfterTurn(s, path.length > 0, o, contacts, messages, R);
    tag(messages.slice(before), { art: "auftrag", zug: turn });
  }
  if (!messages.length) messages.push({ turn, level: "info", text: "Ruhige Lage. Keine Meldungen." });
  finish(s, record, messages, rng);
  eventsEndOfTurn(s, o, R);
  if (s.status === "laufend" && turn >= turnsOf(s, R)) {
    s.status = "zeit";
    s.messages.push({ turn, level: "gefahr", text: (s.mission ?? "durchbruch") === "durchbruch" ? "Zeit abgelaufen – der Durchbruch ist gescheitert." : "Zeit abgelaufen – der Auftrag ist gescheitert." });
  }
  if (s.status === "laufend") {
    s.turn = turn + 1;
    const nextEnv = envAt(s.envPlan, s.turn);
    if (nextEnv.night !== s.night || nextEnv.weather !== s.weather) {
      const what = nextEnv.night !== s.night ? (nextEnv.night ? "Es wird Nacht" : "Es wird Tag") : `Wetterwechsel: ${envLabel(nextEnv)}`;
      s.messages.push({ turn, level: "vorsicht", text: `${what} (ab Zug ${s.turn}: ${WEATHER_EFFECTS[nextEnv.weather]}${nextEnv.night ? ", Nacht: Sicht −2" : ""}).`, event: { art: "wetter", zug: turn } });
    }
    s.night = nextEnv.night;
    s.weather = nextEnv.weather;
  }
  return s;
}

export type { AttackRecord };
