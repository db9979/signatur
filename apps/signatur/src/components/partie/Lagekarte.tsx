// Lagekarte des Jägers (Aufstellung und Zug): Gelände wie die Seekarte, eigene Mittel als moosgrüne Spielmarken,
// Kontakte mit Unsicherheit (Ortung klar, Meldung gestrichelt mit „?“, Peilung als Strich), vermuteter Ort je Seite,
// geplante Bewegungen als Pfeil. Zoom und Verschieben wie in der Fahrt; Tippen wählt ein Feld oder eine Einheit.
import { useId, useMemo, type MouseEvent, type ReactNode } from "react";
import type { Env, GameMap, Hex, JaegerKontakt, UnitKey } from "../../core.ts";
import { key } from "../../core.ts";
import { TerrainLayer } from "../karte/Gelaende.tsx";
import { Spielmarke } from "../karte/Spielmarke.tsx";
import { EnvLayer } from "../karte/Umwelt.tsx";
import { useCamera } from "../karte/kamera.ts";
import { HEX_W, S, along, center, hexAt, hexPoints, mapSize } from "../mapGeom.ts";
import { useReducedMotion } from "../../util/bewegung.ts";

export interface KartenEinheit {
  id: string;
  art: UnitKey;
  pos: Hex;
  felder?: Hex[];
  alive?: boolean;
  active?: boolean;
  schweigt?: boolean;
  kurs?: Hex;
}

export interface KartenVermutung {
  seite: string;
  pos: Hex;
  label: string;
}

export function Lagekarte(p: {
  map: GameMap;
  env?: Env;
  start: Hex;
  einheiten: KartenEinheit[];
  kontakte?: (JaegerKontakt & { alt: number })[];
  vermutet?: KartenVermutung[];
  auswahl?: string | null; // gewählte Einheit
  felder?: Set<string>; // wählbare Felder (Platzregel, Reichweite)
  markiert?: Hex[]; // vorläufig gewählte Felder (Minenfeld/Horchkette)
  plan?: { von: Hex; nach: Hex; art: "bewegen" | "kurs" }[];
  onHex?: (h: Hex) => void;
  onEinheit?: (id: string) => void;
  label: string;
  overlay?: ReactNode;
  testId?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const still = useReducedMotion();
  const { w, h } = mapSize(p.map);
  const cam = useCamera({ mapW: w, mapH: h, enabled: true });
  const small = HEX_W * cam.k < 40;
  const byHex = useMemo(() => {
    const m = new Map<string, KartenEinheit>();
    for (const e of p.einheiten) if (e.art !== "minenfeld" && e.art !== "horchkette") m.set(key(e.pos), e);
    return m;
  }, [p.einheiten]);
  const onClick = (e: MouseEvent<SVGSVGElement>) => {
    if (cam.wasDrag()) return;
    const el = e.target as Element;
    const unit = el.closest?.("[data-einheit]")?.getAttribute("data-einheit");
    const svg = cam.svgRef.current;
    const ctm = svg?.getScreenCTM();
    const pt = ctm && e.isTrusted ? new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse()) : null;
    const hk = el.closest?.("[data-feld]")?.getAttribute("data-feld");
    const hx = hk ? (() => {
      const [c, r] = hk.split(",").map(Number) as [number, number];
      return { c, r };
    })() : pt ? hexAt(p.map, pt.x, pt.y) : null;
    // Feld wählbar: Feld hat Vorrang (z. B. Ziel neben der eigenen Einheit)
    if (hx && p.felder?.has(key(hx)) && p.onHex) return p.onHex(hx);
    if (unit && p.onEinheit) return p.onEinheit(unit);
    if (small && pt && e.isTrusted) return cam.zoomAt(pt.x, pt.y, 54 / HEX_W);
    if (hx && p.onHex) p.onHex(hx);
  };
  const ship = center(p.start);
  return (
    <div ref={cam.wrapRef} className="relative h-full w-full overflow-hidden rounded-lg border border-rule" style={{ touchAction: "none", background: "var(--sg-land)" }} data-zoom={cam.zoomed ? "nah" : "gesamt"}>
      <svg ref={cam.svgRef} viewBox={`0 0 ${w.toFixed(1)} ${h.toFixed(1)}`} className="block h-full w-full select-none" role="img" aria-label={p.label} data-testid={p.testId ?? "lagekarte"} onClick={onClick}>
        <TerrainLayer map={p.map} uid={uid} sea={p.env?.weather === "seegang" ? "seegang" : "ruhig"} />
        {p.env && <EnvLayer env={p.env} uid={uid} w={w} h={h} ship={null} />}
        {[...(p.felder ?? [])].map((k) => {
          const [c, r] = k.split(",").map(Number) as [number, number];
          return <polygon key={`f${k}`} points={hexPoints({ c, r }, S * 0.82)} fill="var(--sg-reach)" stroke="var(--sg-see)" strokeWidth={0.4} data-feld={k} data-testid="feld-waehlbar" style={{ cursor: "pointer" }} />;
        })}
        {/* Startfeld des Gejagten (bekannt) mit Mindestabstand */}
        <g pointerEvents="none" data-testid="startfeld">
          <polygon points={hexPoints(p.start, S * 0.9)} fill="none" stroke="var(--sg-siegel)" strokeWidth={0.8} strokeDasharray="1.6 1" />
          <text x={ship.x} y={ship.y + 1.4} textAnchor="middle" fontSize={3.4} fontWeight={700} fill="var(--sg-siegel)">
            Start
          </text>
        </g>
        {p.einheiten
          .filter((e) => e.felder?.length)
          .flatMap((e) =>
            (e.felder ?? []).map((f) => (
              <polygon key={`m${e.id}${key(f)}`} points={hexPoints(f, S * 0.7)} fill={e.art === "minenfeld" ? "var(--sg-siegel)" : "var(--sg-moos)"} fillOpacity={0.22} stroke={e.art === "minenfeld" ? "var(--sg-siegel)" : "var(--sg-moos)"} strokeWidth={0.6} data-einheit={e.id} />
            )),
          )}
        {(p.markiert ?? []).map((f) => (
          <polygon key={`v${key(f)}`} points={hexPoints(f, S * 0.75)} fill="var(--sg-messing)" fillOpacity={0.35} stroke="var(--sg-messing)" strokeWidth={0.8} pointerEvents="none" data-testid="feld-markiert" />
        ))}
        {(p.kontakte ?? []).map((k, i) => {
          const op = k.alt <= 0 ? 1 : k.alt === 1 ? 0.55 : 0.3;
          if (k.art === "peilung" && k.peilung !== undefined) {
            const from = center(k.von);
            const end = along(from, k.peilung, Math.max(w, h) * 1.2);
            return <line key={`k${i}`} x1={from.x} y1={from.y} x2={end.x} y2={end.y} stroke="var(--sg-messing)" strokeWidth={0.8} strokeDasharray="2 1.4" opacity={op} pointerEvents="none" data-testid="kontakt-peilung" />;
          }
          if (!k.pos) return null;
          const c = center(k.pos);
          return (
            <g key={`k${i}`} transform={`translate(${c.x} ${c.y})`} opacity={op} pointerEvents="none" data-testid={k.art === "meldung" ? "kontakt-meldung" : "kontakt-ortung"}>
              <circle r={S * 0.55} fill="none" stroke="var(--sg-siegel)" strokeWidth={0.9} strokeDasharray={k.unsicher ? "1.4 1" : undefined} />
              <line x1={-S * 0.75} x2={S * 0.75} stroke="var(--sg-siegel)" strokeWidth={0.5} />
              <line y1={-S * 0.75} y2={S * 0.75} stroke="var(--sg-siegel)" strokeWidth={0.5} />
              {k.unsicher && (
                <text x={S * 0.55} y={-S * 0.45} fontSize={4} fontWeight={700} fill="var(--sg-siegel)">
                  ?
                </text>
              )}
            </g>
          );
        })}
        {(p.vermutet ?? []).map((v) => {
          const c = center(v.pos);
          return (
            <g key={`v${v.seite}`} pointerEvents="none" data-testid="vermuteter-ort">
              <polygon points={hexPoints(v.pos, S * 0.95)} fill="var(--sg-siegel)" fillOpacity={0.12} stroke="var(--sg-siegel)" strokeWidth={0.9} />
              <text x={c.x} y={c.y - S * 0.98} textAnchor="middle" fontSize={3.2} fontWeight={700} fill="var(--sg-siegel)">
                {v.label}
              </text>
            </g>
          );
        })}
        {(p.plan ?? []).map((x, i) => {
          const a = center(x.von);
          const b = center(x.nach);
          return (
            <g key={`p${i}`} pointerEvents="none" data-testid={x.art === "kurs" ? "plan-kurs" : "plan-bewegen"}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--sg-accent)" strokeWidth={1.3} strokeDasharray={x.art === "kurs" ? "2 1.2" : undefined} strokeLinecap="round" />
              <circle cx={b.x} cy={b.y} r={2.3} fill="none" stroke="var(--sg-accent)" strokeWidth={0.9} />
            </g>
          );
        })}
        {[...byHex.values()].map((e) => {
          const c = center(e.pos);
          const sel = p.auswahl === e.id;
          return (
            <g key={e.id} transform={`translate(${c.x} ${c.y})`} data-einheit={e.id} data-testid="eigene-einheit" style={{ cursor: p.onEinheit ? "pointer" : undefined }} opacity={e.art === "aufklaerer" && e.active === false ? 0.6 : 1}>
              <circle r={S * 0.8} fill="transparent" />
              <Spielmarke k={e.art} side="eigen" look={e.alive === false ? "tot" : "sicher"} still={still} selected={sel} badge={e.schweigt ? "!" : null} />
            </g>
          );
        })}
        {p.einheiten.filter((e) => e.felder?.length).map((e) => {
          const c = center(e.pos);
          return (
            <g key={`l${e.id}`} transform={`translate(${c.x} ${c.y})`} data-einheit={e.id} style={{ cursor: p.onEinheit ? "pointer" : undefined }}>
              <Spielmarke k={e.art} side="eigen" still selected={p.auswahl === e.id} />
            </g>
          );
        })}
      </svg>
      {cam.zoomed && (
        <button type="button" onClick={() => cam.reset()} className="absolute right-2 top-2 min-h-11 rounded-lg border border-rule bg-card/90 px-3 text-sm font-semibold shadow-sm" data-testid="karte-gesamt">
          Ganze Karte
        </button>
      )}
      {p.overlay}
    </div>
  );
}
