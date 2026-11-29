// Warnungen mit „Was hilft jetzt?“: je Warnung passende Gegenmittel, die der Spieler mit einem Knopf vorwählt.
// Grundlage ist nur das Spielerwissen (wissen.ts), die eigenen Befehle und die eigenen Sichtungen.
import type { GameState, Hex, Orders, WaffenArt } from "../core.ts";
import { RULES, WAFFEN_NAMEN, allowedSpeeds, angleDiff, bearing, depthAllowedAt, envOf, fmtBearing, gunTargets, hasEquip, kpCost, waffenAn, waffenVorrat, waffenVorschau, waffenZiele } from "../core.ts";
import type { SideKnowledge, WarnLevel } from "./wissen.ts";

export type Highlight = "haken" | "kurs60";

export interface Help {
  id: string;
  label: string;
  why: string;
  patch?: Partial<Orders>;
  highlight?: Highlight;
  disabled?: string; // Grund, warum es gerade nicht geht
  active?: boolean; // schon eingestellt
}

export interface Warning {
  id: string;
  level: WarnLevel;
  title: string;
  text: string;
  helps: Help[];
}

/** Geschützziele für Vorschläge: nie Handelsschiffe (die zu beschießen verrät dich und bringt nichts). Nach Variante, nicht nach Beschriftung. */
function gunHelpTargets(s: GameState) {
  return gunTargets(s, RULES).filter((m) => m.variant !== "handel");
}

function patchActive(o: Orders, p: Partial<Orders>): boolean {
  return Object.entries(p).every(([k, v]) => JSON.stringify((o as unknown as Record<string, unknown>)[k] ?? null) === JSON.stringify(v ?? null));
}

/** Waffenbefehl als Patch: eine Waffe je Zug (Bordgeschütz und Torpedo weichen); Luftabwehr schaltet auf freie Abstrahlung. */
export function waffenPatch(art: WaffenArt, ziel: string | null): Partial<Orders> {
  return { waffe: { art, ziel }, gunTarget: null, torpedoTarget: null, ...(art === "fla" ? { emission: "frei" as const } : {}) };
}

/** „Was hilft jetzt?“ mit einer Waffe (REGELN 21): je Ziel ein Knopf mit Wirkung und Preis. */
function weaponHelps(s: GameState, art: WaffenArt, wirkung: string): Help[] {
  if (!waffenAn(s.ship, RULES).includes(art) || waffenVorrat(s.ship, art, RULES) <= 0) return [];
  return waffenZiele(s, art, RULES).map((m) => {
    const v = waffenVorschau(s, art, m.id, RULES);
    return { id: `waffe-${art}-${m.id}`, label: `${WAFFEN_NAMEN[art]}: ${m.label.replace("?", "")}`, why: `${wirkung} (${Math.round((v.chance ?? 0) * 100)} %, ${v.kp} KP) – ${v.text}`, patch: waffenPatch(art, m.id) };
  });
}

/** Gegenmittel prüfen: Kommandopunkte, Ausrüstung, erlaubte Fahrt. */
function finish(s: GameState, o: Orders, helps: Help[]): Help[] {
  const kpMax = RULES.classes[s.ship.cls].kp;
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  return helps.map((h) => {
    if (!h.patch) return h;
    const next = { ...o, ...h.patch };
    const active = patchActive(o, h.patch);
    let disabled: string | undefined;
    if (!active && kpCost(next, RULES) > kpMax) disabled = "zu wenig Kommandopunkte";
    if (h.patch.speed && !speeds.includes(h.patch.speed)) disabled = "Fahrstufe gerade nicht möglich";
    return { ...h, active, disabled };
  });
}

/** Gegenmittel des U-Boots: tiefer gehen, durch die Sprungschicht, getaucht ausweichen, leiser fahren. */
function subHelps(s: GameState, o: Orders, stage: number): Help[] {
  const cur = s.ship.depth ?? "sehrohr";
  const deep = depthAllowedAt(s.map, s.ship.pos, "tief");
  const out: Help[] = [];
  if (cur === "aufgetaucht") out.push({ id: "tauchen", label: "Tauchen (Sehrohrtiefe)", why: "Radar, Sicht und IR fallen auf 1, Abstrahlung still", patch: { depth: "sehrohr" } });
  if (cur !== "tief" && deep) out.push({ id: "tief", label: "Auf Tiefe gehen", why: `nur noch Akustik und Magnetik${s.layer ? ", unter der Sprungschicht" : ""} · kostet ${cur === "aufgetaucht" ? 2 : 1} Hex`, patch: { depth: "tief" } });
  if (stage >= 4 && s.layer) {
    const other = cur === "tief" ? "sehrohr" : deep ? "tief" : null;
    if (other) out.push({ id: "schicht", label: "Durch die Sprungschicht", why: `+${Math.round(RULES.sub.evade.layer * 100)} % gegen Torpedos in diesem Zug`, patch: { depth: other } });
  }
  if (stage >= 4) out.push({ id: "aeusserste", label: "Äußerste Fahrt", why: `getaucht ausweichen ${Math.round(RULES.sub.evade.aeusserste * 100)} % – aber laut`, patch: { speed: "aeusserste" } });
  else out.push({ id: "schleich", label: "Schleichfahrt", why: `Akustik ${RULES.speedMods.schleich.akustik}, Batterie ${RULES.sub.drain.schleich} je Zug`, patch: { speed: "schleich" } });
  if (stage >= 3 && stage < 5) out.push({ id: "haken", label: "Haken schlagen", why: `≥ ${RULES.haken.minHex} Hex mit ≥ ${RULES.haken.minTurnDeg}° Kursänderung: Meldung wertlos`, highlight: "haken" });
  return finish(s, o, out);
}

export function warnings(s: GameState, known: SideKnowledge[], o: Orders): Warning[] {
  const out = shipWarnings(s, known, o);
  if (s.ship.cls !== "uboot") return out;
  return out.map((w) => {
    if (w.id === "uboot") return { ...w, text: "Ein gegnerisches U-Boot hat dich gehört und schießt.", helps: subHelps(s, o, 5) };
    if (!w.id.startsWith("kueste")) return w;
    const stage = known.find((k) => k.side === "kueste")?.stage ?? 1;
    const text = stage >= 5 ? "Ein Torpedo oder eine Waffe ist auf dem Weg. Der Gegner kennt deinen Ort." : w.text;
    return { ...w, text, helps: subHelps(s, o, stage) };
  });
}

function shipWarnings(s: GameState, known: SideKnowledge[], o: Orders): Warning[] {
  const out: Warning[] = [];
  const coast = known.find((k) => k.side === "kueste");
  const sub = known.find((k) => k.side === "uboot");
  const jam = hasEquip(s.ship, "stoer");
  if (coast && coast.stage > 0) {
    const b = coast.bearing;
    const bTxt = b === null ? "" : ` auf ${fmtBearing(b)}`;
    const vague = coast.sure ? "" : " (vermutet – keine neue Meldung)";
    const bow: Help[] = b === null ? [] : [{ id: "bug", label: `Bug zur Peilung ${fmtBearing(b)}`, why: `Radar ${RULES.aspect.bug} gegenüber diesem Sensor`, patch: { refBearing: b } }];
    const jamHelp: Help[] = jam ? [{ id: "stoeren", label: "Stören", why: "Kette −1 gegen Radar, dafür Abstrahlung 6", patch: { jam: true } }] : [];
    if (coast.stage >= 4) {
      out.push({
        id: "kueste-feuer",
        level: coast.stage >= 5 ? "anflug" : "gefahr",
        title: coast.stage >= 5 ? `Anflug${bTxt}!` : `Feuerlösung${bTxt}!`,
        text:
          (coast.stage >= 5 ? "Die Feuerlösung bleibt stehen – der nächste Abschuss kommt, wenn du sie nicht brichst." : "Eine Waffe zielt auf dich. Abschuss im nächsten Zug.") +
          vague,
        helps: finish(s, o, [
          { id: "still-kurs", label: "Still + Kurswechsel ≥ 60°", why: "bricht die Feuerlösung (Warnzeit wird aber kurz)", patch: { emission: "still" }, highlight: "kurs60" },
          ...bow.map((h) => ({ ...h, why: "kleinere Radarsignatur: Täuschkörper wirken besser" })),
          { id: "ir", label: "IR-Unterdrückung", why: "IR −1 gegen Infrarot-Suchköpfe", patch: { irSuppression: true } },
          ...weaponHelps(s, "seeziel", "trifft er den Schützen, ist die Feuerlösung weg"),
        ]),
      });
    } else if (coast.stage === 3) {
      const guns = s.ship.cls === "uboot" ? [] : gunHelpTargets(s);
      out.push({
        id: "kueste-meldung",
        level: "gefahr",
        title: "Du wurdest gemeldet",
        text: `Eine Meldung mit deinem Ort ist an einen Schützen gegangen.${vague}`,
        helps: finish(s, o, [
          { id: "haken", label: "Haken schlagen", why: `≥ ${RULES.haken.minHex} Hex mit ≥ ${RULES.haken.minTurnDeg}° Kursänderung: Meldung wertlos`, highlight: "haken" },
          ...jamHelp,
          ...guns.map((m) => ({ id: `gun-${m.id}`, label: `${m.label} beschießen`, why: `${RULES.gun.kp} KP, verrät dich (Sicht +${RULES.gun.sicht})`, patch: { gunTarget: m.id } })),
          ...weaponHelps(s, "fla", "trug der Aufklärer die Meldung, ist sie gebrochen"),
        ]),
      });
    } else if (coast.stage === 2) {
      out.push({
        id: "kueste-spur",
        level: "gefahr",
        title: `Radar${bTxt} verfolgt dich`,
        text: `Der Gegner hält eine Spur. Noch ein Glied, dann wirst du gemeldet.${vague}`,
        helps: finish(s, o, [
          { id: "still", label: "Abstrahlung still", why: "Abstrahlung 1 – das Küstenradar hört dich nicht mehr", patch: { emission: "still" } },
          ...bow,
          { id: "schleich", label: "Schleichfahrt", why: "Radar −1, Akustik −1, IR −1", patch: { speed: "schleich" } },
          ...jamHelp,
        ]),
      });
    } else {
      out.push({
        id: "kueste-tastet",
        level: coast.soft ? "hinweis" : "vorsicht",
        title: coast.soft ? `Sensor${bTxt} tastet – kein Kontakt` : `Sensor${bTxt} hat dich vielleicht`,
        text: coast.soft
          ? "Dein ESM (eigener Empfänger) hört einen Sender in Reichweite. Er hat dich in diesem Zug nicht erfasst – das heißt aber nicht, dass du sicher bist."
          : `Ein gegnerischer Sensor ist in Reichweite. Noch hat er dich vielleicht nicht.${vague}`,
        helps: finish(s, o, [
          ...bow,
          o.emission === "still"
            ? { id: "still", label: "Abstrahlung still", why: "Abstrahlung 1", patch: { emission: "still" } }
            : { id: "begrenzt", label: "Abstrahlung begrenzt", why: "Abstrahlung 3 statt 6", patch: { emission: "begrenzt" } },
          { id: "land", label: "Hinter Land fahren", why: "Land zwischen dir und dem Sensor schirmt ab" },
        ]),
      });
    }
  }
  if (coast?.jump) {
    const w = out.find((x) => x.id.startsWith("kueste"));
    if (w) w.text = `${w.text} Kettensprung: ${coast.jump}`;
  }
  if (sub && sub.stage >= 5) {
    out.push({
      id: "uboot",
      level: "anflug",
      title: `Torpedo${sub.bearing === null ? "" : ` aus ${fmtBearing(sub.bearing)}`}`,
      text: "Ein U-Boot hat dich gehört. Es hat noch Torpedos.",
      helps: finish(s, o, [
        { id: "aeusserste", label: "Äußerste Fahrt", why: `Ausweichen ${Math.round(RULES.defense.torpedoEvade * 100)} % beim nächsten Torpedo`, patch: { speed: "aeusserste" } },
        { id: "schleich", label: "Schleichfahrt", why: "Akustik −1: schwerer zu hören", patch: { speed: "schleich" } },
        ...weaponHelps(s, "ujagd", "versenkt das U-Boot, bevor es nachlädt"),
      ]),
    });
  }
  if (s.ship.fire) {
    out.push({
      id: "feuer",
      level: "gefahr",
      title: "Feuer an Bord",
      text: `Das Feuer leuchtet: IR +${RULES.fire.ir}, Sicht +${RULES.fire.sicht}.`,
      helps: finish(s, o, [{ id: "brand", label: "Brand bekämpfen", why: `${RULES.fire.fightKp} KP`, patch: { fightFire: true } }]),
    });
  }
  for (const m of s.ship.cls === "uboot" ? [] : gunHelpTargets(s)) {
    if (coast && coast.stage === 3) break; // steht schon bei „Du wurdest gemeldet“
    out.push({
      id: `sicht-${m.id}`,
      level: "vorsicht",
      title: `${m.label} in Geschützreichweite`,
      text: "Es kann dich sehen und melden.",
      helps: finish(s, o, [{ id: `gun-${m.id}`, label: "Bordgeschütz", why: `${RULES.gun.kp} KP, verrät dich (Sicht +${RULES.gun.sicht})`, patch: { gunTarget: m.id } }]),
    });
  }
  const mines = s.marks.filter((m) => m.kind === "minenfeld" && Math.abs(m.pos.r - s.ship.pos.r) <= 3 && Math.abs(m.pos.c - s.ship.pos.c) <= 3);
  if (mines.length) {
    out.push({
      id: "minen",
      level: "vorsicht",
      title: "Minen vermutet",
      text: "Im Flachwasser lösen Magnetik oder Akustik Minen aus.",
      helps: finish(s, o, [
        ...(hasEquip(s.ship, "entmag") ? [{ id: "entmag", label: "Entmagnetisierung", why: `Magnetik ${RULES.degauss.magnetik}`, patch: { degauss: true } }] : []),
        { id: "schleich", label: "Schleichfahrt", why: "Akustik −1", patch: { speed: "schleich" } },
      ]),
    });
  }
  return out;
}

/** „Was hilft jetzt?“ erst abhaken, wenn alles erfüllt ist: bei Hilfen mit Feldern auch ein passendes Ziel gewählt. */
export function checkHelps(list: Warning[], o: Orders, destKey: string | null, hlOf: (h: Highlight) => Set<string>): Warning[] {
  return list.map((w) => ({
    ...w,
    helps: w.helps.map((h) => {
      if (!h.highlight) return h;
      const patchOk = h.patch ? patchActive(o, h.patch) : true;
      return { ...h, active: patchOk && !!destKey && hlOf(h.highlight).has(destKey) };
    }),
  }));
}

/** Felder, die eine Kursänderung von mindestens `minDeg` (und `minHex` Hex Weg) ergeben. */
export function highlightHexes(s: GameState, paths: Map<string, Hex[]>, h: Highlight | null): Set<string> {
  const out = new Set<string>();
  if (!h || s.ship.track.length < 2) return out;
  const minDeg = h === "haken" ? RULES.haken.minTurnDeg : RULES.assignBreak.minTurnDeg;
  const minHex = h === "haken" ? RULES.haken.minHex : 1;
  for (const [k, p] of paths) {
    const end = p[p.length - 1] as Hex;
    if (p.length >= minHex && angleDiff(s.ship.heading, bearing(s.ship.pos, end)) >= minDeg) out.add(k);
  }
  return out;
}
