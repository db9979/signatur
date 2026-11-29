// Auftrag als kleine Plakette (Handy: unten auf der Karte): Mission und Fortschritt in wenigen Zeichen,
// z. B. „Lauschposten 1/3“, „Geleit · Versorger 5/7“, „Treffpunkt Zug 6–7“. Nur Spielerwissen wie im Auftragsfeld.
import type { GameState } from "../../core.ts";
import { RULES, missionName, turnsOf } from "../../core.ts";
import type { SideKnowledge } from "../../lage/wissen.ts";
import { satellitePasses } from "../karte/Deckung.tsx";

export interface Badge {
  text: string;
  urgent: boolean; // jetzt handeln (Treffpunkt-Fenster offen, Satellit über dir)
}

export function missionBadge(s: GameState, known: SideKnowledge[]): Badge {
  const o = s.objective;
  const mission = s.mission ?? "durchbruch";
  const name = missionName(mission, RULES);
  const left = Math.max(0, turnsOf(s, RULES) - s.turn + 1);
  let text = left <= 3 ? `${name} · noch ${left}` : name; // Zugzahl steht in der Kopfzeile; knapp wird sie gezeigt
  let urgent = false;
  if (o && mission === "lauschposten") text = o.phase === "zurueck" || o.phase === "fertig" ? `${name} · zurück` : `${name} ${o.quiet}/${o.quietNeed}`;
  else if (o && mission === "geleit" && s.escort) text = `Geleit · Versorger ${Math.max(0, s.escort.hull)}/${s.escort.hullMax}`;
  else if (o && mission === "treffpunkt") {
    const from = o.meetTurn ?? 0;
    const to = from + RULES.missions.treffpunkt.window - 1;
    urgent = s.turn >= from && s.turn <= to;
    text = `${name} Zug ${from}–${to}${urgent ? " · jetzt" : ""}`;
  } else if (mission === "abschuetteln") text = `${name} · Kette ${known.find((k) => k.side === "kueste")?.stage ?? 0}`;
  else if (o && mission === "abfangen") text = o.convoyHit ? `${name} · absetzen` : `${name} · Zug ${o.meetTurn ?? "?"}`;
  const sat = satellitePasses(s).find((p) => p.turn === s.turn);
  if (sat) {
    urgent = true;
    text += " · Satellit";
  }
  return { text, urgent };
}

export function MissionBadge(p: { state: GameState; known: SideKnowledge[]; open: boolean; onClick: () => void; extra?: string | null }) {
  const b = missionBadge(p.state, p.known);
  return (
    <button
      type="button"
      onClick={p.onClick}
      aria-expanded={p.open}
      aria-label={`Auftrag: ${b.text}${p.extra ? `, ${p.extra}` : ""}. Antippen für Einzelheiten`}
      className={`inline-flex min-h-11 max-w-full items-center gap-1 rounded-full border px-2.5 text-xs font-semibold ${
        b.urgent ? "border-siegel bg-siegel-bg text-siegel" : "border-rule2 bg-card/90 text-ink"
      }`}
      data-testid="auftrag-plakette"
      data-mission={p.state.mission ?? "durchbruch"}
    >
      <span className="truncate">{b.text}</span>
      {p.extra && (
        <span className="shrink-0 rounded-full bg-messing px-1.5 text-paper" data-testid="ereignis-plakette">
          {p.extra}
        </span>
      )}
      <span aria-hidden="true" className="text-ink2">
        {p.open ? "▴" : "▾"}
      </span>
    </button>
  );
}
