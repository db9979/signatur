// Auftrag während der Fahrt (Spielerwissen): Mission, Phase und Fortschritt (Lauschposten, Rückkehr), Versorger mit
// Rumpf (Geleit), vermutete Minenlücke, Zugfenster des Treffpunkts, Kette auf 0 (Abschütteln), Geleitzug (Abfangen),
// dazu der Plan der Satellitenüberflüge auf offener See (Zeitleiste).
import type { ReactNode } from "react";
import type { GameState } from "../../core.ts";
import { RULES, bearing, dist, fmtBearing, knownEvents, missionName, sideGoalResults, turnsOf } from "../../core.ts";
import { OrderCard } from "./Einsatzbefehl.tsx";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { satellitePasses } from "../karte/Deckung.tsx";

function Steps({ items, at }: { items: string[]; at: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-1 text-xs" aria-label="Phasen">
      {items.map((x, i) => (
        <li key={x} className={`rounded px-1.5 py-0.5 ${i < at ? "bg-moos-bg text-moos" : i === at ? "border border-accent bg-inset font-semibold text-ink" : "bg-track text-ink2"}`} data-aktiv={i === at ? "1" : undefined}>
          {i < at ? "✓ " : ""}
          {x}
        </li>
      ))}
    </ol>
  );
}

function Dots({ n, of }: { n: number; of: number }) {
  return (
    <span className="inline-flex gap-0.5 align-middle" aria-label={`${n} von ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`h-2.5 w-2.5 rounded-full ${i < n ? "bg-moos" : "bg-track"}`} />
      ))}
    </span>
  );
}

/** Zeitleiste der Satellitenüberflüge: wann kommt welcher Überflug (Spalte), der aktuelle Zug ist markiert. */
export function SatelliteTimeline({ state: s }: { state: GameState }) {
  const passes = satellitePasses(s);
  if (!passes.length) return null;
  const n = turnsOf(s, RULES);
  const half = RULES.open.satellite.halfWidth;
  const next = passes.find((p) => p.turn >= s.turn);
  return (
    <div className="grid gap-1" data-testid="satellitenplan">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wide text-ink2">Satellitenüberflüge</span>
        <span className={next?.turn === s.turn ? "font-semibold text-siegel" : "text-ink2"}>
          {next ? (next.turn === s.turn ? `jetzt: Spalten ${next.col - half}–${next.col + half} meiden` : `nächster in ${next.turn - s.turn} ${next.turn - s.turn === 1 ? "Zug" : "Zügen"}`) : "keiner mehr"}
        </span>
      </div>
      <div className="relative h-5" aria-hidden="true">
        <div className="absolute inset-x-0 top-2 h-1 rounded bg-track" />
        <div className="absolute top-1 h-3 w-0.5 bg-accent" style={{ left: `${((s.turn - 0.5) / n) * 100}%` }} />
        {passes.map((p) => (
          <span key={p.turn} className={`absolute top-0.5 h-4 w-4 -translate-x-1/2 rounded-full border text-center text-[10px] font-bold leading-[14px] ${p.turn < s.turn ? "border-rule bg-track text-ink2" : "border-siegel bg-siegel-bg text-siegel"}`} style={{ left: `${((p.turn - 0.5) / n) * 100}%` }}>
            {p.turn}
          </span>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-3 text-xs text-ink2">
        {passes.map((p) => (
          <li key={p.turn} className={p.turn === s.turn ? "font-semibold text-siegel" : p.turn < s.turn ? "line-through" : ""}>
            Zug {p.turn}: Spalten {p.col - half}–{p.col + half}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MissionPanel({ state: s, known }: { state: GameState; known: SideKnowledge[] }) {
  const o = s.objective;
  const mission = s.mission ?? "durchbruch";
  const n = turnsOf(s, RULES);
  const left = Math.max(0, n - s.turn + 1);
  let body: ReactNode = <p className="text-sm">Nordrand erreichen.</p>;
  if (o && mission === "lauschposten") {
    const at = o.phase === "hin" ? 0 : o.phase === "lauschen" ? 1 : 2;
    body = (
      <>
        <Steps items={["Hinweg", "Lauschen", "Rückkehr Süd"]} at={o.phase === "fertig" ? 3 : at} />
        <p className="text-sm" data-testid="lauschposten-stand">
          Stille Züge <Dots n={o.quiet} of={o.quietNeed} /> {o.quiet}/{o.quietNeed}
          {o.target ? ` · Zielfeld auf ${fmtBearing(bearing(s.ship.pos, o.target))}, ${dist(s.ship.pos, o.target)} Hex` : ""}
        </p>
        <p className="text-xs text-ink2">{o.phase === "zurueck" ? "Genug gehört: zurück zum Südrand." : "Im Zielfeld liegen bleiben, Abstrahlung still" + (s.ship.cls === "uboot" ? ", nicht aufgetaucht." : ".")}</p>
      </>
    );
  } else if (o && mission === "geleit" && s.escort) {
    const e = s.escort;
    const d = dist(e.pos, s.ship.pos);
    body = (
      <>
        <div className="flex items-center gap-2 text-sm" data-testid="versorger-stand">
          <span className="font-semibold">Versorger</span>
          <span className="flex gap-0.5" aria-label={`Rumpf ${e.hull} von ${e.hullMax}`}>
            {Array.from({ length: e.hullMax }, (_, i) => (
              <span key={i} className={`h-3 w-1.5 rounded-sm ${i < e.hull ? (e.hull > e.hullMax / 2 ? "bg-moos" : "bg-siegel") : "bg-track"}`} />
            ))}
          </span>
          <span className="text-ink2">
            {e.hull <= 0 ? "gesunken" : e.arrived ? "am Ziel" : `${d} Hex hinter dir`}
            {e.fire ? " · Feuer" : ""}
          </span>
        </div>
        <p className="text-xs text-ink2">{o.shipArrived ? "Du bist am Nordrand und wartest auf den Versorger." : "Er folgt deiner Spur bis 2 Hex je Zug. Fla-FK schützen ihn, wenn er höchstens 2 Hex entfernt ist."}</p>
      </>
    );
  } else if (o && mission === "minenluecke") {
    body = (
      <p className="text-sm">
        Durch die verminte Durchfahrt nach Norden.{" "}
        {o.gapHint ? (
          <>
            Lücke vermutet bei <span className="font-mono">{o.gapHint.c},{o.gapHint.r}</span> (Lagebrief, stimmt mit {Math.round(RULES.missions.minenluecke.gapHint * 100)} %).
          </>
        ) : null}
      </p>
    );
  } else if (o && mission === "treffpunkt") {
    const from = o.meetTurn ?? 0;
    const to = from + RULES.missions.treffpunkt.window - 1;
    const now = s.turn >= from && s.turn <= to;
    body = (
      <>
        <p className="text-sm" data-testid="treffpunkt-fenster">
          Fenster Zug {from}–{to}
          {now ? " · jetzt!" : s.turn < from ? ` · beginnt in ${from - s.turn} ${from - s.turn === 1 ? "Zug" : "Zügen"}` : ""}
          {o.target ? ` · Feld auf ${fmtBearing(bearing(s.ship.pos, o.target))}, ${dist(s.ship.pos, o.target)} Hex` : ""}
        </p>
        <p className="text-xs text-ink2">Im Zielfeld stehen, in einem Zug ganz ohne Kontakt – sonst dreht der Versorger ab und versucht es im nächsten Zug.</p>
      </>
    );
  } else if (mission === "abschuetteln") {
    const k = known.find((x) => x.side === "kueste");
    const A = RULES.missions.abschuetteln;
    body = (
      <>
        <p className="text-sm" data-testid="abschuetteln-stand">
          Kette auf 0 bringen – vermutet: <span className="font-mono font-semibold">{k?.stage ?? 0}</span>
        </p>
        <p className="text-xs text-ink2">
          Der Fühlungshalter muss nach Zug {A.shadowTurns} abdrehen, die Ablösung kommt etwa {A.reliefAfter} Züge später.
        </p>
      </>
    );
  } else if (o && mission === "abfangen") {
    body = o.convoyHit ? (
      <p className="text-sm font-semibold text-moos">Geleitzug getroffen! Jetzt absetzen: Nord- oder Südrand.</p>
    ) : (
      <p className="text-sm" data-testid="geleitzug-erwartet">
        Geleitzug erwartet um Zug {o.meetTurn ?? "?"}
        {o.target ? ` auf ${fmtBearing(bearing(s.ship.pos, o.target))}, ${dist(s.ship.pos, o.target)} Hex` : ""}. Erst orten (Sonar, Sehrohr), dann Torpedo.
      </p>
    );
  } else if (mission === "sperrlinie") {
    body = <p className="text-sm">Durch die Enge zwischen den Inseln zum Nordrand – dort horcht eine Kette am Meeresboden.</p>;
  }
  return (
    <section className="grid gap-1.5" data-testid="auftrag" data-mission={mission}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">
          Auftrag: <span className="text-ink">{missionName(mission, RULES)}</span>
        </h2>
        <span className="font-mono text-xs text-ink2">noch {left} {left === 1 ? "Zug" : "Züge"}</span>
      </div>
      {body}
      <SatelliteTimeline state={s} />
      <Ereignisse state={s} />
      {s.ereignisse && (
        <details className="rounded-lg border border-rule" data-testid="befehl-aufklappen">
          <summary className="flex min-h-11 cursor-pointer items-center px-2 text-xs font-semibold uppercase tracking-wide text-ink2">Einsatzbefehl</summary>
          <div className="p-1">
            <OrderCard state={s} compact />
          </div>
        </details>
      )}
    </section>
  );
}

/** Angekündigte Ereignisse und Nebenziele (Spielerwissen) mit Stand. */
function Ereignisse({ state: s }: { state: GameState }) {
  const evs = knownEvents(s).filter((e) => e.stand !== "entfallen");
  if (!evs.length) return null;
  const goals = sideGoalResults(s, RULES);
  return (
    <ul className="grid gap-1" data-testid="ereignisse" aria-label="Ereignisse">
      {evs.map((e) => {
        const g = goals.find((x) => x.id === e.id);
        const state = g ? (g.ok ? "✓ erfüllt" : g.offen ? "offen" : "✗ verfehlt") : e.stand === "laeuft" ? "läuft" : e.stand === "vorbei" ? "vorbei" : "angekündigt";
        const extra = e.ziel ? ` · auf ${fmtBearing(bearing(s.ship.pos, e.ziel))}, ${dist(s.ship.pos, e.ziel)} Hex` : "";
        return (
          <li key={e.id} className="rounded-lg border-l-4 border-messing bg-inset px-2 py-1 text-sm" data-testid="ereignis" data-art={e.art}>
            <span className="font-semibold">{e.titel}</span>
            <span className="text-ink2">
              {extra}
              {e.bis ? ` · bis Zug ${e.bis}` : ""}
              {e.bonus ? ` · +${e.bonus} Punkte` : ""} · {state}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
