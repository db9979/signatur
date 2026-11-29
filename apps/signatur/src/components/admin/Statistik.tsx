// Admin · Statistik: Erfolgs- und Abbruchquote der anonymen Spieldaten je Mission, Schauplatz, Schiff, Stufe und
// Modus, verglichen mit den Simulations-Zielwerten (REGELN 11.4). Auffällig: Abweichung > 15 Prozentpunkte bei
// mindestens 20 beendeten Fahrten. Zeitraum-Filter und CSV-Export (Rohdaten oder Gruppen).
import { useCallback, useEffect, useState } from "react";
import { RULES } from "../../core.ts";
import { get } from "../../konto/api.ts";
import { Button, Card, Segmented } from "../ui.tsx";
import { Field, Note } from "../konto/Feld.tsx";

type Dim = "mission" | "theater" | "ship" | "difficulty" | "mode";
type Ref = "mittel" | "vorsichtig" | "klug";
interface Group {
  value: string;
  runs: number;
  finished: number;
  success: number;
  aborted: number;
  successRate: number | null;
  abortRate: number | null;
  simRate: number | null;
  simRuns: number;
  deviation: number | null;
  flag: boolean;
  avgTurns: number | null;
}
interface Stats {
  total: Group;
  dims: Record<Dim, Group[]>;
  felder: Group[];
  quelle: string;
  flagPp: number;
  flagMin: number;
}

const DIM_NAMES: Record<Dim, string> = { mission: "Mission", theater: "Schauplatz", ship: "Schiff", difficulty: "Stufe", mode: "Modus" };
const MODE_NAMES: Record<string, string> = { frei: "Freie Fahrt", tages: "Tagesfahrt", feldzug: "Feldzug", schnell: "Schnellfahrt" };
const DIFF_NAMES: Record<string, string> = { leicht: "Leicht", normal: "Normal", schwer: "Schwer" };

function label(dim: Dim | "feld", v: string): string {
  const rec = <T extends { name: string }>(o: Record<string, T>, k: string) => o[k]?.name ?? k;
  if (dim === "mission") return rec(RULES.missions, v);
  if (dim === "theater") return rec(RULES.theaters, v);
  if (dim === "ship") return rec(RULES.classes, v);
  if (dim === "difficulty") return DIFF_NAMES[v] ?? v;
  if (dim === "mode") return MODE_NAMES[v] ?? v;
  const [s, d, m, t] = v.split("/") as [string, string, string, string];
  return `${label("ship", s)} · ${label("difficulty", d)} · ${label("mission", m)} · ${label("theater", t)}`;
}

const pc = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)} %`);
const day = (d: Date) => d.toISOString().slice(0, 10);

function Table(props: { dim: Dim | "feld"; rows: Group[] }) {
  if (!props.rows.length) return <p className="text-sm text-ink2">Noch keine Fahrten.</p>;
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="w-full min-w-[34rem] text-sm" data-testid={`statistik-${props.dim}`}>
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-ink2">
            <th className="py-1 pr-2">{props.dim === "feld" ? "Feld" : DIM_NAMES[props.dim]}</th>
            <th className="px-2 text-right">Fahrten</th>
            <th className="px-2 text-right">Erfolg</th>
            <th className="px-2 text-right">Simulation</th>
            <th className="px-2 text-right">Abweichung</th>
            <th className="pl-2 text-right">Abbruch</th>
          </tr>
        </thead>
        <tbody>
          {props.rows.map((g) => (
            <tr key={g.value} className={`border-t border-rule ${g.flag ? "bg-siegel-bg" : ""}`} data-flag={g.flag ? "1" : undefined}>
              <td className="py-1 pr-2">
                {g.flag && (
                  <span className="mr-1 font-bold text-siegel" title="Abweichung über der Schwelle">
                    ⚑
                  </span>
                )}
                {label(props.dim, g.value)}
              </td>
              <td className="px-2 text-right font-mono">{g.runs}</td>
              <td className="px-2 text-right font-mono">{pc(g.successRate)}</td>
              <td className="px-2 text-right font-mono">{pc(g.simRate)}</td>
              <td className={`px-2 text-right font-mono ${g.flag ? "font-bold text-siegel" : ""}`}>{g.deviation === null ? "–" : `${g.deviation > 0 ? "+" : ""}${g.deviation.toFixed(1)} pp`}</td>
              <td className="pl-2 text-right font-mono">{pc(g.abortRate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminStatistik() {
  const [von, setVon] = useState(() => day(new Date(Date.now() - 30 * 86400000)));
  const [bis, setBis] = useState(() => day(new Date()));
  const [ref, setRef] = useState<Ref>("mittel");
  const [dim, setDim] = useState<Dim | "feld">("mission");
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const q = `von=${encodeURIComponent(von)}&bis=${encodeURIComponent(bis)}&ref=${ref}`;
  const load = useCallback(() => {
    get<Stats>(`/api/admin/statistik?${q}`)
      .then((r) => (setS(r), setErr(null)))
      .catch((e: Error) => setErr(e.message));
  }, [q]);
  useEffect(load, [load]);
  const preset = (days: number | null) => {
    setVon(days === null ? "2020-01-01" : day(new Date(Date.now() - days * 86400000)));
    setBis(day(new Date()));
  };
  const flagged = s ? [...(Object.values(s.dims).flat() as Group[]), ...s.felder].filter((g) => g.flag).length : 0;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3" data-testid="admin-statistik">
      <Card title="Spieldaten (anonym)" className="min-w-0">
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Von (JJJJ-MM-TT)" value={von} onChange={setVon} maxLength={10} testId="statistik-von" />
          <Field label="Bis (JJJJ-MM-TT)" value={bis} onChange={setBis} maxLength={10} testId="statistik-bis" />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button kind="ghost" onClick={() => preset(7)}>
            7 Tage
          </Button>
          <Button kind="ghost" onClick={() => preset(30)}>
            30 Tage
          </Button>
          <Button kind="ghost" onClick={() => preset(null)} testId="statistik-alles">
            Alles
          </Button>
        </div>
        <div className="mt-2">
          <Segmented<Ref>
            label="Vergleich mit der Simulation"
            value={ref}
            onChange={setRef}
            options={[
              { value: "mittel", label: "Mittel", hint: "zwischen Vorsichtigem und Klugem" },
              { value: "vorsichtig", label: "Vorsichtiger" },
              { value: "klug", label: "Kluger" },
            ]}
          />
        </div>
        {err && <Note kind="fehler">{err}</Note>}
        {s && (
          <p className="mt-2 text-sm" data-testid="statistik-summe">
            <b>{s.total.runs}</b> Fahrten, davon {s.total.finished} beendet · Erfolg {pc(s.total.successRate)} (Simulation {pc(s.total.simRate)}) · Abbruch {pc(s.total.abortRate)}
            {flagged > 0 && <span className="ml-1 font-semibold text-siegel"> · {flagged} Markierungen</span>}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <a className="min-h-11 rounded-lg border border-rule2 bg-card px-4 py-2 font-semibold" href={`/api/admin/statistik.csv?${q}&art=fahrten`} download data-testid="statistik-csv">
            CSV: Fahrten
          </a>
          <a className="min-h-11 rounded-lg border border-rule2 bg-card px-4 py-2 font-semibold" href={`/api/admin/statistik.csv?${q}&art=gruppen`} download>
            CSV: Quoten
          </a>
        </div>
      </Card>
      <Card className="min-w-0">
        <Segmented<Dim | "feld">
          label="Aufteilung"
          value={dim}
          onChange={setDim}
          compact
          testId="statistik-dim"
          options={[...(Object.keys(DIM_NAMES) as Dim[]).map((d) => ({ value: d, label: DIM_NAMES[d] })), { value: "feld" as const, label: "Felder" }]}
        />
        <div className="mt-2 min-w-0">{s && <Table dim={dim} rows={dim === "feld" ? s.felder : s.dims[dim]} />}</div>
        {s && (
          <p className="mt-2 text-xs text-ink2">
            Erfolg je beendeter Fahrt; Simulation gewichtet nach den gespielten Feldern. ⚑ = Abweichung über {s.flagPp} Prozentpunkte bei mindestens {s.flagMin} Fahrten mit Simulationswert. Quelle der Zielwerte: {s.quelle}. Gespeichert
            wird ohne Konto, IP, Seed und Befehle.
          </p>
        )}
      </Card>
    </div>
  );
}
