// Seekarte als SVG, aus Ebenen zusammengesetzt (Gelände, Umwelt, Ziele, Peilungen, Marken, Schiff, Angriff).
// Während der Fahrt nur Spielerwissen; die wahre Lage erst in der Nachbesprechung (truth/replay).
// Neue Überlagerungen (Wetterzellen, Schifffahrtsweg, Satellitenstreifen) als weitere Ebene zwischen Umwelt und Marken.
import { useEffect, useId, useMemo, useRef, useState, type MouseEvent } from "react";
import type { Env, GameState, Hex, Speed, TurnView, UnitKey } from "../core.ts";
import { PEIL_QUELLE, allHexes, bearing, envOf, exitDistances, key, terrain } from "../core.ts";
import type { Cue } from "../audio/klang.ts";
import type { AttackAnim } from "../lage/angriff.ts";
import { useReducedMotion } from "../util/bewegung.ts";
import { knownActivity } from "../lage/aktivitaet.ts";
import { AttackLayer } from "./karte/Angriff.tsx";
import { EigeneWaffenLayer } from "./karte/EigeneWaffen.tsx";
import { TerrainLayer } from "./karte/Gelaende.tsx";
import type { Rect } from "./karte/kamera.ts";
import { useCamera } from "./karte/kamera.ts";
import { MarksLayer, visibleMarks } from "./karte/Marken.tsx";
import { MapScale } from "./karte/massstab.ts";
import { ShipMarker, useGlide, type Pt } from "./karte/Schiff.tsx";
import { EnvLayer } from "./karte/Umwelt.tsx";
import { TargetsLayer } from "./karte/Ziele.tsx";
import { CoverLabels, CoverLayer, EscortMarker, SonarPings, satellitePasses } from "./karte/Deckung.tsx";
import { glyphName } from "./karte/Symbole.tsx";
import { HEX_W, S, along, center, hexAt, hexPoints, mapSize } from "./mapGeom.ts";
import { ReplayLayer, TruthLayer } from "./TruthLayer.tsx";
import { PartnerLayer, type PartnerKarte } from "./karte/Partner.tsx";

/** Mindestgröße eines Felds zum Antippen (Bildpunkte). Kleiner: erster Tipp vergrößert, zweiter wählt. */
export const MIN_TAP_PX = 44;

export interface LiveMap {
  speed: Speed;
  tracking: boolean; // ein Radar verfolgt (schnellerer Radarstrahl)
  attacks: AttackAnim[];
  pings?: Hex[]; // gehörtes Aktivsonar (Ort des Senders, wie gemeldet)
  onCue: (c: Cue) => void;
  onSettled?: (key: string) => void; // Schiff angekommen und Angriff abgespielt (Rückmeldung erst danach)
}

export interface HexMapProps {
  state: GameState;
  reachable?: Hex[];
  path?: Hex[];
  refBearing?: number | null;
  truth?: boolean;
  replay?: TurnView; // Nachbesprechung: Lage in diesem Zug aus Gegnersicht
  onHex?: (h: Hex) => void;
  onMark?: (id: string) => void;
  onMarkInfo?: (k: UnitKey) => void; // Info-Knopf zur gewählten Marke (Bildkarte)
  onUnit?: (k: UnitKey) => void; // Nachbesprechung: wahre Einheit antippen (Bildkarte)
  onBearing?: (deg: number) => void;
  selectedMark?: string | null;
  highlight?: Set<string>;
  label?: string;
  live?: LiveMap;
  zoom?: { enabled: boolean; focus: Rect | null; focusKey: string; tapZoom?: boolean }; // tapZoom: erster Tipp auf zu kleine Felder vergrößert (Finger)
  maxHeight?: string; // z. B. "58svh" am Handy
  fill?: boolean; // füllt die Fläche des Elternelements (Seitenverhältnis frei, die Kamera passt die Karte ein)
  frameClass?: string; // Rahmen um die Karte (sitzt genau um die Kartenfläche)
  cursor?: Hex | null; // Tastatur-Zielwahl: Feld unter dem Cursor
  description?: string; // Text für Bildschirmleser (Lage auf der Karte)
  partner?: PartnerKarte | null; // 0.8.0 Gemeinsam: Schiff des Partners, Fla-Schirm
}

/** Rechteck (SVG-Einheiten) um Felder und Punkte, mit Rand. */
export function boundsOf(hexes: Hex[], extra: Pt[] = [], pad = S * 1.4): Rect {
  const pts = [...hexes.map(center), ...extra];
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  return { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y };
}

export function HexMap(p: HexMapProps) {
  const s = p.state;
  const uid = useId().replace(/:/g, "");
  const still = useReducedMotion();
  const { w, h } = mapSize(s.map);
  const zoomOn = !!p.zoom?.enabled;
  const cam = useCamera({ mapW: w, mapH: h, enabled: zoomOn });
  const exitD = useMemo(() => (p.reachable ? exitDistances(s.map) : null), [p.reachable, s.map]);
  const hexIndex = useMemo(() => new Map(allHexes(s.map).map((x) => [key(x), x])), [s.map]);
  const env: Env = p.replay ? p.replay.env : envOf(s);

  // Gleiten des Schiffs entlang des letzten Wegs (nur während der Fahrt)
  const rec = s.log[s.log.length - 1];
  const glidePts = useMemo(() => {
    if (!p.live || !rec) return [center(s.ship.pos)];
    const pts: Hex[] = [rec.from];
    for (const x of rec.orders.path) {
      pts.push(x);
      if (x.c === rec.to.c && x.r === rec.to.r) break;
    }
    return pts.map(center);
  }, [p.live, rec, s.ship.pos]);
  const glide = useGlide(glidePts, `${s.seed}-${s.log.length}`, p.replay ? replayHeading(s, p.replay.turn) : s.ship.heading, still || !p.live);
  const shipPt = p.replay ? center(p.replay.to) : glide.pos;

  // Angriff des letzten Zugs abspielen, sobald das Schiff angekommen ist
  const [attackDone, setAttackDone] = useState<string>("");
  const attackKey = `${s.seed}-${s.log.length}`;
  const showAttack = !!p.live && p.live.attacks.length > 0 && !still && !glide.moving && attackDone !== attackKey;
  const settled = p.live?.onSettled;
  useEffect(() => {
    if (!settled || glide.moving || showAttack) return;
    const id = window.setTimeout(() => settled(attackKey), 90);
    return () => window.clearTimeout(id);
  }, [settled, glide.moving, showAttack, attackKey]);

  // Kamera: beim Planen auf Schiff und Ziel; neuer Ausschnitt nur bei neuem Schlüssel
  const focusKey = p.zoom?.focusKey ?? "";
  const focusRect = p.zoom?.focus ?? null;
  const focusRef = useRef(focusRect);
  focusRef.current = focusRect;
  useEffect(() => {
    if (!zoomOn || !focusRef.current) return;
    const f = focusRef.current;
    const id = requestAnimationFrame(() => cam.focus(f, 46 / HEX_W, 58 / HEX_W));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, zoomOn]);

  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    if (cam.wasDrag()) return;
    const svg = cam.svgRef.current;
    const ctm = svg?.getScreenCTM();
    const pt = ctm && e.isTrusted ? new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse()) : null;
    if (zoomOn && e.isTrusted) {
      const now = performance.now();
      const lt = lastTap.current;
      lastTap.current = { t: now, x: e.clientX, y: e.clientY };
      if (now - lt.t < 320 && Math.hypot(e.clientX - lt.x, e.clientY - lt.y) < 30) {
        cam.reset();
        return;
      }
      if (p.zoom?.tapZoom !== false && HEX_W * cam.k < MIN_TAP_PX && pt) {
        cam.zoomAt(pt.x, pt.y, 54 / HEX_W);
        return;
      }
    }
    const el = e.target as Element;
    const un = el.closest?.("[data-unit]")?.getAttribute("data-unit");
    if (un && p.onUnit) return p.onUnit(un as UnitKey);
    const mk = el.closest?.("[data-mark]")?.getAttribute("data-mark");
    if (mk && p.onMark) return p.onMark(mk);
    const pl = el.closest?.("[data-peil]")?.getAttribute("data-peil");
    if (pl && p.onBearing) return p.onBearing(Number(pl));
    const hk = el.closest?.("[data-hex],[data-feld]");
    const hx = hk ? hexIndex.get(hk.getAttribute("data-hex") ?? hk.getAttribute("data-feld") ?? "") : pt ? hexAt(s.map, pt.x, pt.y) : null;
    if (hx && p.onHex && terrain(s.map, hx) !== "land") p.onHex(hx);
  };

  const track = (p.replay ? [s.map.start, ...s.log.slice(0, p.replay.turn).flatMap((t) => t.orders.path)] : s.ship.track).map(center);
  const pathPts = [s.ship.pos, ...(p.path ?? [])].map(center);
  const marks = useMemo(() => (!p.truth && !p.replay ? visibleMarks(s) : []), [p.truth, p.replay, s]);
  const activity = useMemo(() => knownActivity(s, marks, satellitePasses(s)), [s, marks]);
  const selMark = p.selectedMark ? marks.find((m) => m.id === p.selectedMark) : undefined;
  const fresh = s.turn - 1;
  const zoomed = zoomOn && cam.zoomed;
  const refEnd = p.refBearing !== undefined && p.refBearing !== null ? along(shipPt, p.refBearing, 40) : null;
  const pathEnd = pathPts[pathPts.length - 1] as Pt;

  return (
    <div
      ref={cam.wrapRef}
      className={`relative mx-auto w-full overflow-hidden ${p.fill ? "h-full" : ""} ${p.frameClass ?? ""}`}
      style={{
        aspectRatio: p.fill ? undefined : `${w.toFixed(1)} / ${h.toFixed(1)}`,
        maxHeight: p.maxHeight,
        maxWidth: p.maxHeight && !zoomOn && !p.fill ? `calc(${p.maxHeight} * ${(w / h).toFixed(4)})` : undefined,
        touchAction: zoomOn ? "none" : "pan-y",
        background: p.fill ? undefined : "var(--sg-land)",
      }}
      data-zoom={zoomed ? "nah" : "gesamt"}
    >
      <svg
        ref={cam.svgRef}
        viewBox={`0 0 ${w.toFixed(1)} ${h.toFixed(1)}`}
        className="block h-full w-full select-none"
        role="img"
        aria-label={p.label ?? "Seekarte"}
        aria-describedby={p.description ? `${uid}-text` : undefined}
        data-testid="karte"
        data-cols={s.map.cols}
        data-rows={s.map.rows}
        onClick={onClick}
      >
        <MapScale.Provider value={cam.k}>
        <TerrainLayer map={s.map} uid={uid} sea={env.weather === "seegang" ? "seegang" : "ruhig"} />
        {s.cover && <CoverLayer state={s} cover={s.cover} uid={uid} w={w} h={h} still={still} />}
        <EnvLayer env={env} uid={uid} w={w} h={h} ship={p.truth ? null : shipPt} />
        {/* Ziele und Beschriftungen über Nacht und Dunst: Auftragsmarken und Text bleiben hell und lesbar */}
        {s.cover && <CoverLabels state={s} cover={s.cover} w={w} />}
        {!p.truth && !p.replay && <TargetsLayer state={s} w={w} />}
        {(p.reachable ?? []).map((hx) => {
          const hl = p.highlight?.has(key(hx));
          return (
            <polygon
              key={`r${key(hx)}`}
              points={hexPoints(hx, S * 0.82)}
              fill={hl ? "var(--sg-hl)" : "var(--sg-reach)"}
              stroke={hl ? "var(--sg-moos)" : "var(--sg-see)"}
              strokeWidth={hl ? 0.7 : 0.35}
              strokeOpacity={hl ? 1 : 0.7}
              data-hex={key(hx)}
              data-reach="1"
              data-hl={hl ? "1" : undefined}
              data-exit={exitD ? exitD.get(key(hx)) : undefined}
              style={{ cursor: "pointer" }}
            />
          );
        })}
        <clipPath id={`${uid}-rand`}>
          <rect x={0} y={0} width={w} height={h} />
        </clipPath>
        {!p.replay && (
          <g clipPath={`url(#${uid}-rand)`}>
          {s.bearings.map((b, i) => {
            const from = center(b.from);
            const age = fresh - b.turn;
            const end = along(from, b.bearing, Math.max(w, h) * 1.2);
            const fire = b.label === PEIL_QUELLE.feuerleitung;
            const tap = !!p.onBearing && age <= 0;
            return (
              <g key={`b${i}`} data-peil={tap ? String(b.bearing) : undefined} style={{ cursor: tap ? "pointer" : undefined }}>
                {tap && <line x1={from.x} y1={from.y} x2={end.x} y2={end.y} stroke="transparent" strokeWidth={5} />}
                <line
                  x1={from.x}
                  y1={from.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={fire ? "var(--sg-siegel)" : "var(--sg-messing)"}
                  strokeWidth={age <= 0 ? 0.8 : 0.6}
                  strokeDasharray="2 1.4"
                  opacity={age <= 0 ? 0.95 : age === 1 ? 0.5 : 0.25}
                  className={age <= 0 && !still ? "sg-peil-neu" : undefined}
                  pointerEvents="none"
                  data-testid="peilung"
                />
              </g>
            );
          })}
          </g>
        )}
        {refEnd && (
          <line x1={shipPt.x} y1={shipPt.y} x2={refEnd.x} y2={refEnd.y} stroke="var(--sg-see)" strokeWidth={0.7} strokeDasharray="0.8 1.2" pointerEvents="none" data-testid="bezug-linie" />
        )}
        {track.length > 1 && (
          <polyline points={track.map((t) => `${t.x},${t.y}`).join(" ")} fill="none" stroke="var(--sg-ink)" strokeWidth={0.7} strokeDasharray="1.5 1" opacity={0.55} pointerEvents="none" />
        )}
        {pathPts.length > 1 && (
          <g pointerEvents="none">
            <polyline points={pathPts.map((t) => `${t.x},${t.y}`).join(" ")} fill="none" stroke="var(--sg-accent)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" data-testid="geplanter-weg" />
            <circle cx={pathEnd.x} cy={pathEnd.y} r={2.2} fill="none" stroke="var(--sg-accent)" strokeWidth={0.9} />
          </g>
        )}
        {p.cursor && (
          <polygon points={hexPoints(p.cursor, S * 0.9)} fill="none" stroke="var(--sg-ink)" strokeWidth={1.2} strokeDasharray="2 1" pointerEvents="none" data-testid="ziel-cursor" />
        )}
        <MarksLayer marks={marks} selected={p.selectedMark ?? null} tracking={!!p.live?.tracking} tappable={!!p.onMark} still={still} activity={activity} />
        {p.truth && !p.replay && <TruthLayer state={s} still={still} tap={!!p.onUnit} />}
        {p.replay && <ReplayLayer state={s} view={p.replay} still={still} tap={!!p.onUnit} />}
        {p.live?.pings && <SonarPings hexes={p.live.pings} runKey={attackKey} still={still} />}
        {!p.replay && <EscortMarker state={s} />}
        {!p.replay && p.partner && <PartnerLayer p={p.partner} still={still} />}
        {!p.replay && <EigeneWaffenLayer state={s} live={!!p.live} still={still} runKey={attackKey} />}
        <ShipMarker
          pos={shipPt}
          heading={glide.heading}
          speed={p.live ? p.live.speed : null}
          fire={s.ship.fire && !p.replay}
          still={still}
          cls={s.ship.cls}
          depth={p.replay ? s.log[p.replay.turn - 1]?.depth : s.ship.depth}
        />
        {showAttack && p.live && <AttackLayer attacks={p.live.attacks} ship={shipPt} escort={s.escort ? center(s.escort.pos) : null} runKey={attackKey} onCue={p.live.onCue} onDone={() => setAttackDone(attackKey)} />}
        </MapScale.Provider>
      </svg>
      {p.description && (
        <p id={`${uid}-text`} className="sr-only" data-testid="karte-text">
          {p.description}
        </p>
      )}
      {selMark && p.onMarkInfo && (
        <button
          type="button"
          onClick={() => p.onMarkInfo?.(selMark.variant ?? selMark.kind)}
          className="absolute left-2 top-2 inline-flex min-h-11 max-w-[60%] items-center gap-1.5 rounded-lg border border-rule bg-card/90 px-3 text-sm font-semibold shadow-sm"
          data-testid="marke-info"
        >
          <span aria-hidden="true" className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink2 font-serif text-xs italic">
            i
          </span>
          <span className="truncate">{glyphName(selMark.kind, selMark.variant)}</span>
        </button>
      )}
      {zoomed && (
        <button
          type="button"
          onClick={() => cam.reset()}
          className="absolute right-2 top-2 min-h-11 rounded-lg border border-rule bg-card/90 px-3 text-sm font-semibold shadow-sm"
          data-testid="karte-gesamt"
        >
          Ganze Karte
        </button>
      )}
      {showAttack && (
        <button type="button" onClick={() => setAttackDone(attackKey)} className="absolute bottom-2 right-2 min-h-11 rounded-lg border border-rule bg-card/90 px-3 text-sm">
          Überspringen
        </button>
      )}
    </div>
  );
}

/** Fahrtrichtung nach Zug `turn`: Richtung des letzten Zugs, in dem das Schiff gefahren ist. */
function replayHeading(s: GameState, turn: number): number {
  for (let i = turn - 1; i >= 0; i--) {
    const t = s.log[i];
    if (t && (t.from.c !== t.to.c || t.from.r !== t.to.r)) return bearing(t.from, t.to);
  }
  return 0;
}
