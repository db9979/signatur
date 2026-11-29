// Admin: laufende Partien und offene Einladungen sehen (mit Art), abbrechen (ohne Wertung, mit Rückfrage); gemeldete
// Nachrichten aus „Gemeinsam“ entfernen oder behalten. Der Server prüft die Rechte bei jedem Aufruf selbst.
import { useCallback, useEffect, useState } from "react";
import { get, post } from "../../konto/api.ts";
import { Card, Confirm } from "../ui.tsx";
import { TD, Tabelle, useTabelle } from "./Tabelle.tsx";
import { AdminNachrichten } from "./Nachrichten.tsx";

const ART: Record<string, string> = { jagd: "Jagd", ujagd: "U-Jagd", gemeinsam: "Gemeinsam" };
const ROLLE: Record<string, string> = { jaeger: "Jäger", gejagter: "Gejagter", geleitschutz: "Geleitschutz", partner: "Partner" };

interface Row {
  id: number;
  art?: string;
  gemeldet?: number;
  status: string;
  phase: string;
  turn: number;
  turn_due: number | null;
  deadline_hours: number;
  stufe: string;
  schauplatz: string;
  spieler: { name: string; rolle: string }[];
}

const fmt = (t: number | null) => (t ? new Date(t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "–");

export function AdminPartien() {
  const [rows, setRows] = useState<Row[]>([]);
  const [ask, setAsk] = useState<Row | null>(null);
  const table = useTabelle();
  const load = useCallback(() => void get<{ partien: Row[] }>("/api/admin/partien").then((r) => setRows(r.partien)), []);
  useEffect(load, [load]);
  const who = (r: Row) => r.spieler.map((s) => `${s.name} (${ROLLE[s.rolle] ?? s.rolle})`).join(" · ") || "–";
  const stop = (r: Row) => (
    <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => setAsk(r)} data-testid="partie-abbrechen">
      {r.status === "offen" ? "schließen" : "abbrechen"}
    </button>
  );
  return (
    <div className="grid gap-3">
    <Card title="Partien (laufend und offen)" testId="admin-partien">
      {table ? (
        <Tabelle head={["#", "Art", "Spieler", "Status", "Zug", "Frist", "Stufe", "Ort", ""]} count={rows.length} empty="Keine laufenden Partien.">
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-rule">
              <td className={`${TD} font-mono`}>{r.id}</td>
              <td className={TD}>
                {ART[r.art ?? "jagd"]}
                {r.gemeldet ? <span className="ml-1 text-xs text-siegel">{r.gemeldet} gemeldet</span> : null}
              </td>
              <td className={`${TD} font-semibold`}>{who(r)}</td>
              <td className={TD}>{r.status === "offen" ? "Einladung" : r.phase}</td>
              <td className={`${TD} text-right font-mono`}>{r.turn}</td>
              <td className={`${TD} text-xs whitespace-nowrap`}>{fmt(r.turn_due)} ({r.deadline_hours} h)</td>
              <td className={TD}>{r.stufe}</td>
              <td className={TD}>{r.schauplatz}</td>
              <td className={`${TD} text-right`}>{stop(r)}</td>
            </tr>
          ))}
        </Tabelle>
      ) : (
        <div className="grid gap-2">
          {rows.length === 0 && <p className="text-sm text-ink2">Keine laufenden Partien.</p>}
          {rows.map((r) => (
            <div key={r.id} className="rounded-lg border border-rule p-2 text-sm">
              <div className="font-semibold">
                #{r.id} · {ART[r.art ?? "jagd"]} · {who(r)}
              </div>
              <div className="text-ink2">
                {r.status === "offen" ? "Einladung" : `${r.phase}, Zug ${r.turn}`} · Frist {fmt(r.turn_due)} · {r.stufe} · {r.schauplatz}
              </div>
              {stop(r)}
            </div>
          ))}
        </div>
      )}
      <Confirm
        open={!!ask}
        title={ask?.status === "offen" ? "Einladung schließen?" : "Partie abbrechen?"}
        text={ask?.status === "offen" ? "Die Einladung wird geschlossen." : "Die Partie endet ohne Wertung; beide Spieler werden benachrichtigt."}
        yes={ask?.status === "offen" ? "Schließen" : "Abbrechen"}
        no="Zurück"
        danger
        onYes={() => {
          const r = ask;
          setAsk(null);
          if (r) void post(`/api/admin/partien/${r.id}/abbrechen`).then(load);
        }}
        onNo={() => setAsk(null)}
      />
    </Card>
    <AdminNachrichten />
    </div>
  );
}
