// Die Fahrt: Zustand, Befehle und Kamera; die Anordnung je Bildschirm liegt in components/fahrt/FahrtHandy.tsx
// (Lageband mit Auftragsplakette, Rückmeldungszeile, Karte über die Resthöhe, schlanke Leiste mit Blatt und Reitern)
// und FahrtPC.tsx (PC dreispaltig, Tablet zweispaltig). Nie Seiten-Scrollen während der Fahrt; Tastatur: Ziel mit
// Pfeiltasten und Leertaste, Kürzel (siehe Kuerzel.tsx). Klangkulisse folgt der Haltung (audio/klang.ts).
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { GameState, Hex, Orders, WaffenArt } from "../core.ts";
import { RULES, WAFFEN_NAMEN, waffenZiele, allowedSpeeds, aspectFor, batteryAfter, bearing, envOf, fitOrders, fmtBearing, key, knownEvents, movePaths, resolveTurn, threshold, validateOrders } from "../core.ts";
import { cue, radioChatter, setScene } from "../audio/klang.ts";
import { lastAttacks } from "../lage/angriff.ts";
import type { Help, Highlight, Warning } from "../lage/hilfe.ts";
import { checkHelps, highlightHexes, warnings as buildWarnings } from "../lage/hilfe.ts";
import { RISK_NAMES, riskPreview, worstRisk } from "../lage/risiko.ts";
import { turnFeedback } from "../lage/rueckmeldung.ts";
import { eventsOf, knownChains } from "../lage/wissen.ts";
import { prefersReducedMotion, useMedia, useReducedMotion } from "../util/bewegung.ts";
import { HexMap, boundsOf } from "../components/HexMap.tsx";
import { MarkLegend, visibleMarks } from "../components/karte/Marken.tsx";
import { HEX_W, along, center } from "../components/mapGeom.ts";
import { MessageLog } from "../components/MessageLog.tsx";
import { Measures, RefBearing, SpeedEmission } from "../components/PostureControls.tsx";
import { waffenPatch } from "../components/fahrt/Waffen.tsx";
import { depthOk, normalizeSub } from "../components/fahrt/UBoot.tsx";
import { SignatureBar } from "../components/SignatureBar.tsx";
import { RiskPill, RiskPreview } from "../components/fahrt/Risiko.tsx";
import type { SheetTab } from "../components/fahrt/Aktionsleiste.tsx";
import type { Pop } from "../components/fahrt/Lageband.tsx";
import { LEVEL_NAMES } from "../components/fahrt/Kette.tsx";
import { ShipSide } from "../components/schiffe/Seitenansicht.tsx";
import { FahrtHandy } from "../components/fahrt/FahrtHandy.tsx";
import { FahrtPC } from "../components/fahrt/FahrtPC.tsx";
import { useHints } from "../components/fahrt/Hinweise.ts";
import { DEPTH_KEYS, EMISSION_KEYS, SPEED_KEYS, ShortcutHelp, useShortcutHelpOpen, useShortcuts } from "../components/fahrt/Kuerzel.tsx";
import { nextCursor } from "../components/fahrt/Zielwahl.ts";
import { mapText } from "../lage/vorlesen.ts";
import { useFinger, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";
import { useUnitCard } from "../components/Einheitenkarte.tsx";
import type { PartnerKarte } from "../components/karte/Partner.tsx";

const sw = (c: string, dash = false) => <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ background: dash ? "transparent" : c, border: `1px ${dash ? "dashed" : "solid"} ${c}` }} />;

/** Weitere Zeichen der Karte: Versorger, Regenschauer, Frachter, Schallbereiche, Satellitenstreifen. */
function legendExtras(s: GameState) {
  const out: { key: string; icon: ReactNode; label: string }[] = [];
  if (s.escort) out.push({ key: "versorger", icon: sw("var(--sg-moos)"), label: "Versorger" });
  if (s.objective?.gapHint) out.push({ key: "luecke", icon: sw("var(--sg-brass)", true), label: "Lücke? (Lagebrief)" });
  if (s.cover) {
    out.push({ key: "regen", icon: sw("var(--sg-see)", true), label: "Regenschauer (zieht)" });
    out.push({ key: "frachter", icon: sw("var(--sg-ink2)"), label: "Handelsschiff" });
    out.push({ key: "schall", icon: <span className="text-xs font-bold">♪±</span>, label: "Schall gut/schlecht" });
  }
  if (s.threats.some((t) => t.variant === "satellit")) out.push({ key: "satellit", icon: sw("var(--sg-siegel)", true), label: "Satellitenstreifen" });
  out.push({ key: "ziel", icon: sw("var(--sg-moos)", true), label: "Ziel" });
  out.push({ key: "erreichbar", icon: sw("var(--sg-see)"), label: "erreichbar (umrandet)" });
  out.push({ key: "peilung", icon: <span className="inline-block w-4 border-t-2 border-dashed border-messing" />, label: "Peilung" });
  if (knownEvents(s).some((e) => e.ziel)) out.push({ key: "ereignis", icon: sw("var(--sg-messing)", true), label: "Nebenziel / Notruf / Verband?" });
  return out;
}

export function PlayScreen(props: {
  state: GameState;
  orders: Orders;
  teaching: boolean;
  onOrders: (o: Orders) => void;
  onResolved: (s: GameState) => void;
  sheetOpen?: boolean; // Einführung: Blatt von außen öffnen
  onSheet?: (open: boolean) => void;
  onSubmit?: (o: Orders) => void; // 0.7.0 Partie: Befehle an den Server statt lokal auswerten
  waiting?: string | null; // 0.7.0 Partie: abgegeben, „Warte auf Gegner“ (Ausführen gesperrt)
  partner?: PartnerKarte | null; // 0.8.0 Gemeinsam: Partner auf der Karte
  zusatz?: { lage?: ReactNode; befehle?: ReactNode; karte?: ReactNode }; // 0.8.0 Gemeinsam: Partner, Datenlink, Nachrichten
}) {
  const { state: s } = props;
  const size = useGroesse();
  const finger = useFinger();
  const still = useReducedMotion();
  const desktop = size !== "handy";
  const portrait = useMedia("(orientation: portrait)");
  const dreispaltig = useMedia("(min-width: 1180px)"); // darunter wäre die Lage-Spalte zu schmal für die Kette
  useKopfHoehe();
  // Seegang, Schaden oder Ausfall können die gewählte Fahrstufe verbieten: dann die schnellste erlaubte nehmen.
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  // Beim U-Boot: getaucht immer still, Schnorcheln nur auf Sehrohrtiefe, „Tief“ nur wo erlaubt.
  const orders: Orders = fitOrders(s, normalizeSub(s, speeds.includes(props.orders.speed) ? props.orders : { ...props.orders, speed: speeds[speeds.length - 1] ?? "schleich" }));
  const [dest, setDest] = useState<Hex | null>(null);
  const [cursor, setCursor] = useState<Hex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selMark, setSelMark] = useState<string | null>(null);
  const [zielwahl, setZielwahl] = useState<WaffenArt | null>(null); // Waffe wartet auf eine angetippte Marke
  const [hl, setHl] = useState<Highlight | null>(null);
  const [sheetLocal, setSheetLocal] = useState(false);
  const [tab, setTab] = useState<SheetTab>("massnahmen");
  const [pop, setPop] = useState<Pop>(null);
  const [settled, setSettled] = useState("");
  const [focusBump, setFocusBump] = useState<{ n: number; to: { x: number; y: number } | null }>({ n: 0, to: null });
  const sheetOpen = props.sheetOpen ?? sheetLocal;
  const setSheet = (o: boolean) => (props.onSheet ? props.onSheet(o) : setSheetLocal(o));
  const [unitCard, openUnit] = useUnitCard();
  const [hintsOn] = useHints(`${s.seed}|${s.mission ?? "durchbruch"}|${s.daily ?? ""}`);
  const [keys, setKeys] = useState(false);
  useShortcutHelpOpen(() => setKeys(true));
  // Einführung öffnet das Blatt bei „Signatur“ und „Haltung“: dann den Reiter Signatur & Risiko zeigen
  useEffect(() => {
    if (props.sheetOpen) setTab("signatur");
  }, [props.sheetOpen]);

  // Geleit: Am Ziel wartet das eigene Schiff auf den Versorger – keine Bewegung anbieten (sonst lehnt der Kern ab)
  const waitEscort = Boolean(s.escort && s.objective?.shipArrived);
  const paths = useMemo(
    () => (waitEscort ? new Map<string, Hex[]>() : movePaths(s, orders.speed, RULES, orders.depth)),
    [s, orders.speed, orders.depth, waitEscort],
  );
  const path = dest ? (paths.get(key(dest)) ?? []) : [];
  const planned: Orders = { ...orders, path };
  const end = path.length ? (path[path.length - 1] as Hex) : s.ship.pos;
  const heading = path.length ? bearing(s.ship.pos, end) : s.ship.heading;
  const aspect = orders.refBearing === null ? null : aspectFor(heading, orders.refBearing, RULES);
  const reach = useMemo(() => [...paths.values()].map((p) => p[p.length - 1] as Hex), [paths]);
  const known = useMemo(() => knownChains(s), [s]);
  const sub = s.ship.cls === "uboot";
  const battAfter = sub ? batteryAfter(s.ship, planned, RULES) : 0;
  const warns = useMemo(() => {
    const list = checkHelps(buildWarnings(s, known, orders), orders, dest ? key(dest) : null, (h) => highlightHexes(s, paths, h));
    // U-Boot: Batterie früh warnen (ab 6), mit Gegenmitteln
    const b = s.ship.battery ?? 0;
    if (sub && b <= 6) {
      const depth = orders.depth ?? s.ship.depth ?? "sehrohr";
      list.push({
        id: "batterie",
        level: b <= 2 ? "gefahr" : "vorsicht",
        title: `Batterie schwach (${b})`,
        text: "Getaucht leert sich die Batterie mit jedem Zug. Ist sie leer, musst du auftauchen – laut und sichtbar.",
        helps: [
          ...(depth === "sehrohr" ? [{ id: "schnorcheln", label: "Schnorcheln", why: `lädt ${RULES.sub.charge}, aber Akustik +${RULES.sub.snorkel.akustik}`, patch: { snorkel: true }, active: !!orders.snorkel }] : []),
          ...(depth === "tief" ? [{ id: "sehrohr", label: "Auf Sehrohrtiefe", why: "dort kannst du schnorcheln", patch: { depth: "sehrohr" as const }, active: false }] : []),
          { id: "schleich", label: "Schleichfahrt", why: `verbraucht nur ${RULES.sub.drain.schleich} je Zug`, patch: { speed: "schleich" as const }, active: orders.speed === "schleich" },
        ],
      });
    }
    return list;
  }, [s, known, orders, dest, paths, sub]);
  const risks = riskPreview(s, planned);
  const worst = worstRisk(risks);
  const fb = useMemo(() => turnFeedback(s), [s]);
  const attacks = useMemo(() => lastAttacks(s), [s]);
  const pings = useMemo(() => eventsOf(s, s.log.length, "aktivsonar").flatMap((m) => (m.event?.hex ? [m.event.hex] : [])), [s]);
  const highlight = useMemo(() => highlightHexes(s, paths, hl), [s, paths, hl]);
  const set = (patch: Partial<Orders>) => props.onOrders({ ...orders, ...patch });
  const coast = known.find((k) => k.side === "kueste");
  const turnKey = `${s.seed}-${s.log.length}`;
  const fbReady = settled === turnKey || still;

  // Ton, Vibration, Funk nach jedem Zug (Angriffe tönen während ihrer Animation)
  const lastLen = useRef(s.log.length);
  useEffect(() => {
    if (s.log.length === lastLen.current) return;
    lastLen.current = s.log.length;
    setHl(null);
    setCursor(null);
    const before = knownChains(s, s.log.length - 1).find((k) => k.side === "kueste")?.stage ?? 0;
    if ((coast?.stage ?? 0) > before && (coast?.stage ?? 0) >= 2 && (coast?.stage ?? 0) < 5) cue("warn");
    else cue(pings.length ? "aktivsonar" : "ping");
    if (s.messages.some((m) => m.turn === s.log.length && m.event)) radioChatter();
    if (prefersReducedMotion() && attacks.length) cue(attacks.some((a) => a.hits) ? "treffer" : "alarm");
  }, [s, coast, attacks, pings]);

  // Klangkulisse: Seegang, Fahrt, Tiefe, Funkstille, Gefahr
  const level = coast?.level ?? null;
  useEffect(() => {
    setScene({
      sea: envOf(s).weather === "seegang" ? "seegang" : "ruhig",
      speed: path.length ? orders.speed : "liegen",
      submerged: sub && (s.ship.depth ?? "sehrohr") !== "aufgetaucht",
      quiet: orders.emission === "still",
      danger: level === "anflug" ? 2 : level === "gefahr" ? 1 : 0,
    });
  }, [s, orders.speed, orders.emission, path.length, sub, level]);
  useEffect(() => () => setScene(null), []);

  // Kamera: beim Planen auf Schiff und erreichbare Felder (Schiff im mittleren Drittel), eine Warnung mit Peilung
  // holt die Peilung ins Bild
  const ship = center(s.ship.pos);
  const warnBearing = coast && coast.stage > 0 && coast.sure ? coast.bearing : null;
  const extra = [focusBump.to, warnBearing !== null ? along(ship, warnBearing, HEX_W * 3) : null].filter((x): x is { x: number; y: number } => !!x);
  const box = boundsOf([s.ship.pos, ...reach], extra);
  // Schiff in die Mitte des Ausschnitts rücken (höchstens ein Drittel daneben)
  const half = { w: Math.max(box.x + box.w - ship.x, ship.x - box.x), h: Math.max(box.y + box.h - ship.y, ship.y - box.y) };
  const focus = { x: ship.x - half.w, y: ship.y - half.h, w: half.w * 2, h: half.h * 2 };
  const focusKey = `${s.seed}-${s.turn}-${orders.speed}-${orders.depth ?? ""}-${focusBump.n}`;

  const onHex = (h: Hex) => {
    setError(null);
    if (dest && key(dest) === key(h)) setDest(null);
    else if (paths.has(key(h))) setDest(h);
  };
  const marks = visibleMarks(s);
  const onMark = (id: string) => {
    const m = marks.find((x) => x.id === id);
    if (!m) return;
    // Zielwahl einer Waffe: gültige Marke antippen setzt das Ziel (und öffnet am Handy wieder die Maßnahmen)
    if (zielwahl && waffenZiele(s, zielwahl, RULES).some((x) => x.id === id)) {
      set(waffenPatch(zielwahl, id));
      setZielwahl(null);
      setSelMark(id);
      if (!desktop) openSheet("massnahmen");
      return;
    }
    if (selMark === id && paths.has(key(m.pos))) return onHex(m.pos);
    setSelMark(id);
    set({ refBearing: bearing(s.ship.pos, m.pos) });
  };
  const onBearing = (deg: number) => {
    setSelMark(null);
    set({ refBearing: deg });
  };
  const onHelp = (_w: Warning, h: Help) => {
    if (h.patch) set(h.patch);
    if (h.highlight) setHl(hl === h.highlight ? null : h.highlight);
    if (h.patch?.refBearing !== undefined && h.patch.refBearing !== null) setFocusBump((f) => ({ n: f.n + 1, to: along(ship, h.patch?.refBearing ?? 0, HEX_W * 3) }));
    if (h.id === "land" || h.highlight) setFocusBump((f) => ({ n: f.n + 1, to: null }));
  };
  const blocked = props.waiting ?? (sub && battAfter < 0 ? "Batterie reicht nicht: auftauchen, schnorcheln oder langsamer fahren." : null);
  const go = () => {
    if (blocked) return;
    const err = validateOrders(s, planned, RULES);
    if (err) {
      setError(err);
      return;
    }
    if (props.onSubmit) {
      props.onSubmit(planned);
      setDest(null);
      setSheet(false);
      setPop(null);
      return;
    }
    const next = resolveTurn(s, planned, RULES);
    setDest(null);
    setSelMark(null);
    setSheet(false);
    setPop(null);
    setZielwahl(null);
    props.onOrders({ ...orders, path: [], fightFire: false, gunTarget: null, heli: false, jam: false, torpedoTarget: null, snorkel: false, repair: false, waffe: null });
    props.onResolved(next);
  };
  const goLabel = path.length ? `Zug ${s.turn} ausführen` : `Liegen bleiben · Zug ${s.turn}`;
  const howTo = finger
    ? "Ziel antippen (umrandet markiert). Zwei Finger zoomen, Doppeltippen zeigt alles. Marke antippen = Bezugspeilung."
    : "Ziel anklicken (umrandete Felder) oder mit Pfeiltasten wählen und Leertaste. Mausrad zoomt. Marke anklicken = Bezugspeilung. Ohne Ziel bleibt das Schiff liegen.";
  const hintText = zielwahl
    ? `Ziel für ${WAFFEN_NAMEN[zielwahl]} antippen: eine eigene Ortung in Reichweite (Esc bricht ab).`
    : waitEscort
    ? "Am Ziel: Du wartest auf den Versorger. Haltung einstellen, dann Zug ausführen."
    : hintsOn
      ? path.length
        ? `Ziel: ${path.length} Hex, Kurs ${Math.round(heading)}°. Nochmal antippen hebt auf.`
        : howTo
      : null;
  const hint: ReactNode =
    hintText || hl ? (
      <span data-testid="zielhinweis">
        {hintText}
        {hl && `${hintText ? " " : ""}Grün umrandet: Felder für ${hl === "haken" ? "einen Haken" : "einen Kurswechsel ≥ 60°"}.`}
      </span>
    ) : null;

  // Tastatur: 1–3 Fahrt, Q/W/E Abstrahlung bzw. Tiefe, Pfeile + Leertaste Ziel, M Maßnahmen, B Bezugspeilung, L Lage,
  // Enter, Esc, ?
  const openSheet = (t: SheetTab) => {
    setTab(t);
    setPop(null);
    setSheet(true);
  };
  useShortcuts(
    {
      speed: (i) => {
        const v = SPEED_KEYS[i];
        if (v && speeds.includes(v)) set({ speed: v });
      },
      second: (i) => {
        if (sub) {
          const d = DEPTH_KEYS[i];
          if (d && depthOk(s, d)) set({ depth: d, ...(d !== "sehrohr" ? { snorkel: false } : {}) });
        } else {
          const e = EMISSION_KEYS[i];
          if (e) set({ emission: e });
        }
      },
      arrow: (dx, dy) => setCursor((c) => nextCursor(c ?? dest ?? s.ship.pos, reach, dx, dy) ?? c),
      space: () => {
        if (cursor) onHex(cursor);
      },
      measures: () => {
        if (desktop) document.querySelector<HTMLElement>('[data-testid="haltung"] button:not([disabled])')?.focus();
        else openSheet("massnahmen");
      },
      bearing: () => {
        if (!marks.length) return;
        const i = (marks.findIndex((m) => m.id === selMark) + 1) % marks.length;
        const m = marks[i];
        if (m) onMark(m.id);
      },
      lage: () => {
        if (desktop) document.querySelector<HTMLElement>('aside[aria-label="Lage"]')?.focus();
        else setPop(pop === "lage" ? null : "lage");
      },
      go,
      escape: () => {
        setZielwahl(null);
        setDest(null);
        setCursor(null);
        setSelMark(null);
        setHl(null);
        setSheet(false);
        setPop(null);
      },
      help: () => setKeys((k) => !k),
    },
    true,
  );

  const srMap = mapText(s, marks, reach.length, dest, path.length);
  const top = warns[0];
  const srLage = `Zug ${s.turn}. Kette ${coast?.stage ?? 0} von 5${coast?.soft ? ", nur getastet" : ""}. ${top ? `${LEVEL_NAMES[top.level]}: ${top.title}.` : "Keine Warnung."} Risiko am Ziel ${RISK_NAMES[worst]}.`;
  const map = (
    <HexMap
      state={s}
      reachable={reach}
      path={path}
      refBearing={orders.refBearing}
      onHex={onHex}
      onMark={onMark}
      onMarkInfo={openUnit}
      onBearing={onBearing}
      selectedMark={selMark}
      highlight={highlight}
      cursor={cursor}
      description={srMap}
      partner={props.partner ?? null}
      live={{ speed: orders.speed, tracking: (coast?.stage ?? 0) >= 2 && !!coast?.sure, attacks, pings, onCue: cue, onSettled: setSettled }}
      zoom={{ enabled: true, focus: desktop ? null : focus, focusKey, tapZoom: finger }}
      fill
      frameClass=""
      label="Seekarte: Ziel antippen, Marke antippen für die Bezugspeilung"
    />
  );
  const legend = <MarkLegend marks={marks} tappable extra={legendExtras(s)} onInfo={openUnit} />;
  const overlay = (
    <>
      {unitCard}
      <ShortcutHelp open={keys} onClose={() => setKeys(false)} hints={howTo} />
    </>
  );
  const riskBlock = <RiskPreview risks={risks} teaching={props.teaching} threshold={threshold(s, RULES)} />;
  const sigBlock = (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Signatur im nächsten Zug</div>
      <SignatureBar state={s} orders={planned} aspect={aspect} />
    </div>
  );
  const bearingBlock = !sub || (orders.depth ?? s.ship.depth) === "aufgetaucht" ? <RefBearing orders={orders} aspect={aspect} set={set} /> : null;
  const measures = (
    <Measures
      state={s}
      orders={orders}
      set={set}
      zielwahl={zielwahl}
      onZielwahl={(art) => {
        setZielwahl(art);
        if (art && !desktop) setSheet(false);
      }}
    />
  );
  const evRunning = knownEvents(s).filter((e) => e.stand === "laeuft");
  const eventBadge = evRunning.length ? (evRunning[0]?.art === "notruf" ? "Notruf" : evRunning[0]?.art === "nebenziel" ? "Nebenziel" : evRunning[0]?.art === "ausfall" ? "Ausfall" : "Befehl") : null;

  if (desktop)
    return (
      <FahrtPC
        cols={size === "pc" && dreispaltig ? 3 : 2}
        portrait={portrait}
        state={s}
        known={known}
        warnings={warns}
        onHelp={onHelp}
        highlight={hl}
        fb={fb}
        map={map}
        legend={legend}
        log={<MessageLog messages={s.messages} turn={s.turn} />}
        hint={hint}
        controls={<SpeedEmission state={s} orders={orders} planned={planned} set={set} />}
        measures={measures}
        bearing={bearingBlock}
        sigRisk={
          <>
            {sigBlock}
            {riskBlock}
          </>
        }
        riskLine={
          <p className="flex items-center justify-between gap-2 text-sm" data-testid="risiko-zeile">
            <span className="text-ink2">Risiko am Ziel{orders.refBearing !== null ? ` · Bezug ${fmtBearing(orders.refBearing)}` : ""}</span>
            <RiskPill level={worst} />
          </p>
        }
        onGo={go}
        goLabel={goLabel}
        moving={path.length > 0}
        blocked={blocked}
        error={error}
        overlay={overlay}
        srLage={srLage}
        zusatzLage={props.zusatz?.lage}
        zusatzBefehle={props.zusatz?.befehle}
      />
    );

  return (
    <FahrtHandy
      state={s}
      known={known}
      warnings={warns}
      onHelp={onHelp}
      highlight={hl}
      fb={fb}
      fbReady={fbReady}
      map={map}
      hint={hint}
      orders={orders}
      planned={planned}
      set={set}
      worst={worst}
      sheetOpen={sheetOpen}
      sheetTab={tab}
      onSheet={(o, t) => {
        if (t) setTab(t);
        setSheet(o);
      }}
      pop={pop}
      onPop={setPop}
      onGo={go}
      goLabel={goLabel}
      moving={path.length > 0}
      blocked={blocked}
      error={error}
      eventBadge={eventBadge}
      srLage={srLage}
      zusatzKarte={props.zusatz?.karte}
      sheet={
        tab === "massnahmen" ? (
          <div className="grid gap-4" data-testid="details">
            {measures}
            {bearingBlock}
          </div>
        ) : tab === "signatur" ? (
          <div className="grid gap-4" data-testid="details">
            <div className="flex items-center gap-3">
              <ShipSide cls={s.ship.cls} damage={1 - s.ship.hull / s.ship.hullMax} fire={s.ship.fire} still={still} depth={orders.depth ?? s.ship.depth} layer={!!s.layer} className="h-auto w-28 shrink-0" />
              <div className="text-sm">
                <div className="font-serif text-lg font-semibold">{RULES.classes[s.ship.cls].name}</div>
                <div className="text-ink2">
                  Rumpf {s.ship.hull}/{s.ship.hullMax}
                  {s.ship.fire ? " · Feuer an Bord" : ""}
                </div>
              </div>
            </div>
            {riskBlock}
            {sigBlock}
          </div>
        ) : (
          <div className="grid gap-4" data-testid="details">
            {legend}
            <MessageLog messages={s.messages} turn={s.turn} />
          </div>
        )
      }
      overlay={overlay}
    />
  );
}
