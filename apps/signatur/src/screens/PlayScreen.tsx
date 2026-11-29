// Die Fahrt: Zustand, Befehle und Kamera; die Anordnung je Bildschirm liegt in components/fahrt/FahrtHandy.tsx
// (Lageband, Karte über die Resthöhe, schlanke Leiste mit Details-Blatt) und FahrtPC.tsx (PC dreispaltig, Tablet
// zweispaltig). Nie Seiten-Scrollen während der Fahrt; Tastenkürzel am PC.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { GameState, Hex, Orders } from "../core.ts";
import { RULES, allowedSpeeds, aspectFor, bearing, envOf, key, movePaths, resolveTurn, threshold, validateOrders } from "../core.ts";
import { cue } from "../audio/klang.ts";
import { lastAttacks } from "../lage/angriff.ts";
import type { Help, Highlight, Warning } from "../lage/hilfe.ts";
import { highlightHexes, warnings as buildWarnings } from "../lage/hilfe.ts";
import { riskPreview, worstRisk } from "../lage/risiko.ts";
import { turnFeedback } from "../lage/rueckmeldung.ts";
import { eventsOf, knownChains } from "../lage/wissen.ts";
import { prefersReducedMotion, useMedia } from "../util/bewegung.ts";
import { HexMap, boundsOf } from "../components/HexMap.tsx";
import { MarkLegend, visibleMarks } from "../components/karte/Marken.tsx";
import { HEX_W, along, center } from "../components/mapGeom.ts";
import { MessageLog } from "../components/MessageLog.tsx";
import { SpeedEmission } from "../components/PostureControls.tsx";
import { depthOk, normalizeSub } from "../components/fahrt/UBoot.tsx";
import { Details } from "../components/fahrt/Details.tsx";
import { FahrtHandy } from "../components/fahrt/FahrtHandy.tsx";
import { FahrtPC } from "../components/fahrt/FahrtPC.tsx";
import { useHints } from "../components/fahrt/Hinweise.ts";
import { DEPTH_KEYS, EMISSION_KEYS, SPEED_KEYS, ShortcutHelp, useShortcuts } from "../components/fahrt/Kuerzel.tsx";
import { TurnFeedback } from "../components/fahrt/Rueckmeldung.tsx";
import { useFinger, useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";
import { useUnitCard } from "../components/Einheitenkarte.tsx";

const sw = (c: string, dash = false) => <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm" style={{ background: dash ? "transparent" : c, border: `1px ${dash ? "dashed" : "solid"} ${c}` }} />;

/** Weitere Zeichen der Karte: Versorger, Regenschauer, Frachter, Schallbereiche, Satellitenstreifen. */
function legendExtras(s: GameState) {
  const out: { key: string; icon: ReactNode; label: string }[] = [];
  if (s.escort) out.push({ key: "versorger", icon: sw("var(--sg-moos)"), label: "Versorger" });
  if (s.objective?.gapHint) out.push({ key: "luecke", icon: sw("var(--sg-brass)", true), label: "Lücke? (Lagebrief)" });
  if (s.cover) {
    out.push({ key: "regen", icon: sw("var(--sg-see)", true), label: "Regenschauer (zieht)" });
    out.push({ key: "frachter", icon: sw("var(--sg-ink2)"), label: "Frachter" });
    out.push({ key: "schall", icon: <span className="text-xs font-bold">♪±</span>, label: "Schall gut/schlecht" });
  }
  if (s.threats.some((t) => t.variant === "satellit")) out.push({ key: "satellit", icon: sw("var(--sg-siegel)", true), label: "Satellitenstreifen" });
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
}) {
  const { state: s } = props;
  const size = useGroesse();
  const finger = useFinger();
  const desktop = size !== "handy";
  const portrait = useMedia("(orientation: portrait)");
  const dreispaltig = useMedia("(min-width: 1180px)"); // darunter wäre die Lage-Spalte zu schmal für die Kette
  useKopfHoehe();
  // Seegang oder Schaden können die gewählte Fahrstufe verbieten: dann die schnellste erlaubte nehmen.
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  // Beim U-Boot: getaucht immer still, Schnorcheln nur auf Sehrohrtiefe, „Tief“ nur wo erlaubt.
  const orders: Orders = normalizeSub(s, speeds.includes(props.orders.speed) ? props.orders : { ...props.orders, speed: speeds[speeds.length - 1] ?? "schleich" });
  const [dest, setDest] = useState<Hex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selMark, setSelMark] = useState<string | null>(null);
  const [hl, setHl] = useState<Highlight | null>(null);
  const [sheetLocal, setSheetLocal] = useState(false);
  const [focusBump, setFocusBump] = useState<{ n: number; to: { x: number; y: number } | null }>({ n: 0, to: null });
  const sheetOpen = props.sheetOpen ?? sheetLocal;
  const setSheet = (o: boolean) => (props.onSheet ? props.onSheet(o) : setSheetLocal(o));
  const measuresRef = useRef<HTMLDivElement | null>(null);
  const [unitCard, openUnit] = useUnitCard();
  const [hintsOn, toggleHints] = useHints(`${s.seed}|${s.mission ?? "durchbruch"}|${s.daily ?? ""}`);
  const [keys, setKeys] = useState(false);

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
  const warns = useMemo(() => buildWarnings(s, known, orders), [s, known, orders]);
  const risks = riskPreview(s, planned);
  const fb = useMemo(() => turnFeedback(s), [s]);
  const attacks = useMemo(() => lastAttacks(s), [s]);
  const pings = useMemo(() => eventsOf(s, s.log.length, "aktivsonar").flatMap((m) => (m.event?.hex ? [m.event.hex] : [])), [s]);
  const highlight = useMemo(() => highlightHexes(s, paths, hl), [s, paths, hl]);
  const set = (patch: Partial<Orders>) => props.onOrders({ ...orders, ...patch });
  const coast = known.find((k) => k.side === "kueste");

  // Ton und Vibration nach jedem Zug (Angriffe tönen während ihrer Animation)
  const lastLen = useRef(s.log.length);
  useEffect(() => {
    if (s.log.length === lastLen.current) return;
    lastLen.current = s.log.length;
    setHl(null);
    const before = knownChains(s, s.log.length - 1).find((k) => k.side === "kueste")?.stage ?? 0;
    if ((coast?.stage ?? 0) > before && (coast?.stage ?? 0) >= 2 && (coast?.stage ?? 0) < 5) cue("warn");
    else cue(pings.length ? "aktivsonar" : "ping");
    if (prefersReducedMotion() && attacks.length) cue(attacks.some((a) => a.hits) ? "treffer" : "alarm");
  }, [s, coast, attacks, pings]);

  // Kamera: beim Planen auf Schiff und erreichbare Felder, eine Warnung mit Peilung holt die Peilung ins Bild
  const ship = center(s.ship.pos);
  const warnBearing = coast && coast.stage > 0 && coast.sure ? coast.bearing : null;
  const extra = [focusBump.to, warnBearing !== null ? along(ship, warnBearing, HEX_W * 3) : null].filter((x): x is { x: number; y: number } => !!x);
  const focus = boundsOf([s.ship.pos, ...reach], extra);
  const focusKey = `${s.seed}-${s.turn}-${orders.speed}-${orders.depth ?? ""}-${focusBump.n}`;

  const onHex = (h: Hex) => {
    setError(null);
    if (dest && key(dest) === key(h)) setDest(null);
    else if (paths.has(key(h))) setDest(h);
  };
  const onMark = (id: string) => {
    const m = visibleMarks(s).find((x) => x.id === id);
    if (!m) return;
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
  const go = () => {
    const err = validateOrders(s, planned, RULES);
    if (err) {
      setError(err);
      return;
    }
    const next = resolveTurn(s, planned, RULES);
    setDest(null);
    setSelMark(null);
    setSheet(false);
    props.onOrders({ ...orders, path: [], fightFire: false, gunTarget: null, heli: false, jam: false, torpedoTarget: null, snorkel: false });
    props.onResolved(next);
  };
  const goLabel = `Zug ${s.turn} ausführen${path.length ? "" : " (liegen bleiben)"}`;
  const howTo = finger
    ? "Ziel antippen (hell markiert). Zwei Finger zoomen, Doppeltippen zeigt alles. Marke antippen = Bezugspeilung."
    : "Ziel anklicken (hell markierte Felder), Mausrad zoomt. Marke anklicken = Bezugspeilung. Ohne Ziel bleibt das Schiff liegen.";
  const hintText = waitEscort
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
        {hl && `${hintText ? " " : ""}Grün: Felder für ${hl === "haken" ? "einen Haken" : "einen Kurswechsel ≥ 60°"}.`}
      </span>
    ) : null;

  // Tastenkürzel (vor allem PC): 1–3 Fahrt, Q/W/E Abstrahlung bzw. Tiefe, Enter, Esc, ?
  const sub = s.ship.cls === "uboot";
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
      go,
      escape: () => {
        setDest(null);
        setSelMark(null);
        setHl(null);
        setSheet(false);
      },
      help: () => setKeys((k) => !k),
    },
    true,
  );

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
      live={{ speed: orders.speed, tracking: (coast?.stage ?? 0) >= 2 && !!coast?.sure, attacks, pings, onCue: cue }}
      zoom={{ enabled: true, focus: desktop ? null : focus, focusKey, tapZoom: finger }}
      fill
      frameClass=""
      label="Seekarte: Ziel antippen, Marke antippen für die Bezugspeilung"
    />
  );
  const legend = <MarkLegend marks={visibleMarks(s)} tappable extra={legendExtras(s)} onInfo={openUnit} />;
  const overlay = (
    <>
      {unitCard}
      <ShortcutHelp open={keys} onClose={() => setKeys(false)} hints={howTo} />
    </>
  );
  const common = { threshold: threshold(s, RULES), risks, aspect, teaching: props.teaching, set, state: s, orders: planned };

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
        details={<Details ref={measuresRef} {...common} showLog={false} ship={false} />}
        onGo={go}
        goLabel={goLabel}
        error={error}
        onKeys={() => setKeys(true)}
        overlay={overlay}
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
      map={map}
      hint={hint}
      hintOn={hintsOn}
      onHintToggle={toggleHints}
      orders={orders}
      planned={planned}
      set={set}
      worst={worstRisk(risks)}
      sheetOpen={sheetOpen}
      onSheet={(o, toMeasures) => {
        setSheet(o);
        if (toMeasures) requestAnimationFrame(() => measuresRef.current?.scrollIntoView({ block: "start" }));
      }}
      onGo={go}
      goLabel={goLabel}
      error={error}
      sheet={
        <Details
          ref={measuresRef}
          {...common}
          extra={
            <>
              <TurnFeedback fb={fb} testId="rueckmeldung-blatt" />
              <div>
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Legende</div>
                {legend}
              </div>
            </>
          }
        />
      }
      overlay={overlay}
    />
  );
}
