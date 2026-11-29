// Admin · Fehler (0.8.1): Fehlerberichte der App, nach Fehlertyp gruppiert – Anzahl, zuerst/zuletzt, Version,
// Bildschirm, Gerät, Stack (ohne Adressen und Abfragen). Als erledigt markieren; tritt er wieder auf, ist er wieder offen.
import { useCallback, useEffect, useState } from "react";
import { fmtDateTime, get, post } from "../../konto/api.ts";
import { Button, Card } from "../ui.tsx";
import { Marke } from "./Tabelle.tsx";

interface FehlerZeile {
  id: number;
  message: string;
  stack: string;
  quelle: string;
  version: string;
  screen: string;
  geraet: string;
  count: number;
  first_at: number;
  last_at: number;
  erledigt_at: number | null;
}

const QUELLE: Record<string, string> = { fehler: "Fehler", versprechen: "Versprechen", react: "Anzeige" };

export function AdminFehler() {
  const [alle, setAlle] = useState(false);
  const [d, setD] = useState<{ fehler: FehlerZeile[]; offen: number; aufbewahrung: number } | null>(null);
  const [auf, setAuf] = useState<number | null>(null);
  const load = useCallback(() => void get<{ fehler: FehlerZeile[]; offen: number; aufbewahrung: number }>(`/api/admin/fehler${alle ? "?alle=1" : ""}`).then(setD), [alle]);
  useEffect(load, [load]);
  const mark = (id: number, erledigt: boolean) => void post(`/api/admin/fehler/${id}/erledigt`, { erledigt }).then(load);
  return (
    <Card title={`Fehler${d ? ` · ${d.offen} offen` : ""}`}>
      <p className="text-xs text-ink2">
        Unbehandelte Fehler aus der App, ohne Personenbezug (kein Konto, keine IP, keine Seeds). Gleiche Fehler sind zusammengefasst. Aufbewahrung {d?.aufbewahrung ?? 90} Tage. Neuer Fehlertyp → Mail an ADMIN_EMAIL (höchstens eine je Stunde).
      </p>
      <label className="mt-2 flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={alle} onChange={(e) => setAlle(e.target.checked)} data-testid="fehler-alle" /> auch erledigte zeigen
      </label>
      <ul className="mt-1 grid gap-2" data-testid="fehler-liste">
        {d?.fehler.map((f) => (
          <li key={f.id} className="rounded-lg border border-rule p-2" data-testid="fehler-eintrag">
            <div className="flex flex-wrap items-center gap-1.5">
              <Marke look={f.erledigt_at ? "aus" : "gefahr"}>{f.erledigt_at ? "erledigt" : `${f.count}×`}</Marke>
              <span className="min-w-0 break-words font-mono text-xs font-semibold">{f.message}</span>
            </div>
            <p className="mt-1 text-xs text-ink2">
              {QUELLE[f.quelle] ?? f.quelle} · Version {f.version}
              {f.screen && ` · ${f.screen}`}
              {f.geraet && ` · ${f.geraet}`} · zuerst {fmtDateTime(f.first_at)} · zuletzt {fmtDateTime(f.last_at)}
            </p>
            <div className="mt-1 flex flex-wrap gap-2">
              {f.stack && (
                <Button kind="ghost" onClick={() => setAuf(auf === f.id ? null : f.id)}>
                  {auf === f.id ? "Stack verbergen" : "Stack zeigen"}
                </Button>
              )}
              <Button kind="ghost" onClick={() => mark(f.id, !f.erledigt_at)} testId="fehler-erledigt">
                {f.erledigt_at ? "Wieder öffnen" : "Erledigt"}
              </Button>
            </div>
            {auf === f.id && <pre className="mt-1 overflow-x-auto rounded bg-inset p-2 text-xs whitespace-pre-wrap">{f.stack}</pre>}
          </li>
        ))}
        {d && !d.fehler.length && <li className="text-sm text-ink2">Keine {alle ? "" : "offenen "}Fehler.</li>}
      </ul>
    </Card>
  );
}
