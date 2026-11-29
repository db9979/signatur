// Admin · Betrieb · Überwachung (0.8.1): Befunde der Server-Prüfung (Mailversand, Fristen-Lauf, Datenbank, Sicherung,
// Wächter auf dem Pi), Reverse-Proxy (eingetragen und zuletzt gesehen) und Startwarnungen.
import { fmtDateTime, post } from "../../konto/api.ts";
import { Button, Card } from "../ui.tsx";
import { Note } from "../konto/Feld.tsx";
import { Marke } from "./Tabelle.tsx";

export interface Befund {
  key: string;
  stufe: "ok" | "warnung" | "fehler";
  titel: string;
  text: string;
}

export interface UeberwachungDaten {
  ueberwachung?: Befund[];
  fehlerOffen?: number;
  waechter?: string[];
  proxy?: { mode: "aus" | "alle" | "liste"; liste: string[]; zuletzt: { remote: string; at: number; trusted: boolean } | null };
  warnungen?: string[];
}

const LOOK = { ok: "ok", warnung: "warn", fehler: "gefahr" } as const;
const WORT = { ok: "in Ordnung", warnung: "Warnung", fehler: "Problem" } as const;

export function UeberwachungKarte<T extends UeberwachungDaten>(props: { ops: T; onOps: (o: T) => void }) {
  const o = props.ops;
  const p = o.proxy;
  return (
    <Card title="Überwachung">
      {!!o.warnungen?.length && (
        <div className="mb-2 grid gap-1">
          {o.warnungen.map((w) => (
            <Note key={w} kind="fehler">
              {w}
            </Note>
          ))}
        </div>
      )}
      <ul className="grid gap-1 text-sm" data-testid="ueberwachung">
        {(o.ueberwachung ?? []).map((b) => (
          <li key={b.key} className="flex items-start gap-2 border-t border-rule pt-1" data-stufe={b.stufe}>
            <Marke look={LOOK[b.stufe]}>{WORT[b.stufe]}</Marke>
            <span className="min-w-0">
              <span className="font-semibold">{b.titel}</span> <span className="text-ink2">{b.text}</span>
            </span>
          </li>
        ))}
        {o.fehlerOffen !== undefined && (
          <li className="flex items-start gap-2 border-t border-rule pt-1">
            <Marke look={o.fehlerOffen ? "warn" : "ok"}>{o.fehlerOffen ? `${o.fehlerOffen} offen` : "keine"}</Marke>
            <span className="font-semibold">Fehlerberichte der App</span>
          </li>
        )}
      </ul>
      {p && (
        <p className="mt-2 text-xs text-ink2" data-testid="proxy-info">
          Reverse-Proxy: {p.mode === "liste" ? `nur ${p.liste.join(", ")}` : p.mode === "alle" ? "jede Gegenstelle (Altwert TRUST_PROXY=1 – bitte Proxy-Adresse eintragen)" : "keiner eingetragen"}
          {p.zuletzt && ` · zuletzt X-Forwarded-For von ${p.zuletzt.remote} (${p.zuletzt.trusted ? "ausgewertet" : "ignoriert"}, ${fmtDateTime(p.zuletzt.at)})`}
        </p>
      )}
      {!!o.waechter?.length && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-ink2">Wächter auf dem Pi (letzte Einträge)</p>
          <ul className="mt-1 grid gap-0.5 font-mono text-xs text-ink2">
            {o.waechter.map((l, i) => (
              <li key={i} className="break-words">
                {l}
              </li>
            ))}
          </ul>
          <Button kind="ghost" className="mt-1" onClick={() => void post<T>("/api/admin/betrieb/waechter-gelesen").then(props.onOps)}>
            Als gelesen markieren
          </Button>
        </div>
      )}
    </Card>
  );
}
