// Admin: gemeldete Nachrichten zwischen Partnern („Gemeinsam“) – offene zuerst; entfernen (verschwindet bei beiden)
// oder behalten. Der Text wird nur als Text angezeigt.
import { useCallback, useEffect, useState } from "react";
import { get, post } from "../../konto/api.ts";
import { Card } from "../ui.tsx";

interface Gemeldet {
  id: number;
  match_id: number;
  turn: number;
  text: string;
  created_at: number;
  reported_at: number | null;
  report_status: "offen" | "erledigt" | "entfernt";
  von: string | null;
  melder: string | null;
}

const fmt = (t: number | null) => (t ? new Date(t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "–");
const STAND: Record<string, string> = { offen: "offen", erledigt: "behalten", entfernt: "entfernt" };

export function AdminNachrichten() {
  const [rows, setRows] = useState<Gemeldet[] | null>(null);
  const load = useCallback(() => void get<{ nachrichten: Gemeldet[] }>("/api/admin/nachrichten").then((r) => setRows(r.nachrichten), () => setRows([])), []);
  useEffect(load, [load]);
  const act = (id: number, aktion: "entfernen" | "behalten") => void post(`/api/admin/nachrichten/${id}`, { aktion }).then(load);
  return (
    <Card title="Gemeldete Nachrichten" testId="admin-nachrichten">
      {rows === null ? (
        <p className="text-sm text-ink2">Lädt …</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-ink2">Keine gemeldeten Nachrichten.</p>
      ) : (
        <ul className="grid gap-2">
          {rows.map((r) => (
            <li key={r.id} className={`grid gap-1 rounded-lg border p-2 text-sm ${r.report_status === "offen" ? "border-siegel" : "border-rule"}`} data-testid="gemeldete-nachricht">
              <span className="text-xs text-ink2">
                Partie #{r.match_id} · Zug {r.turn} · von {r.von ?? "?"} · gemeldet von {r.melder ?? "?"} am {fmt(r.reported_at)} · {STAND[r.report_status]}
              </span>
              <span className="break-words rounded bg-inset px-2 py-1">{r.text}</span>
              {r.report_status === "offen" && (
                <span className="flex gap-2">
                  <button type="button" className="min-h-11 px-2 underline" onClick={() => act(r.id, "entfernen")} data-testid="nachricht-entfernen">
                    Entfernen
                  </button>
                  <button type="button" className="min-h-11 px-2 underline" onClick={() => act(r.id, "behalten")} data-testid="nachricht-behalten">
                    Behalten
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
