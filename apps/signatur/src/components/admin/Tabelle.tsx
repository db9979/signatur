// Gemeinsame Bausteine des Admin-Bereichs: Tabelle (am PC) mit Kopfzeile, Suchfeld und Statusmarke. Am Handy zeigen
// die Bereiche dieselben Daten als Karten.
import type { ReactNode } from "react";
import { useGroesse } from "../layout/Geruest.tsx";

/** Tabellen nur am PC; Handy und Tablet zeigen Karten. */
export function useTabelle(): boolean {
  return useGroesse() === "pc";
}

export const TD = "px-2 py-1.5 align-middle";

export function Tabelle(props: { head: string[]; children: ReactNode; testId?: string; empty?: string; count: number }) {
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-rule2">
            {props.head.map((h, i) => (
              <th key={i} scope="col" className="px-2 py-1.5 text-left text-xs font-semibold uppercase tracking-wide whitespace-nowrap text-ink2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody data-testid={props.testId}>
          {props.children}
          {props.count === 0 && props.empty && (
            <tr>
              <td colSpan={props.head.length} className={`${TD} text-ink2`}>
                {props.empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Kleine Marke für Rolle und Zustand. */
export function Marke(props: { look: "ok" | "warn" | "gefahr" | "admin" | "aus"; children: ReactNode }) {
  const look = {
    ok: "border-moos text-moos",
    warn: "border-warn text-warn",
    gefahr: "border-siegel text-siegel",
    admin: "border-2 border-brass bg-inset font-semibold text-ink",
    aus: "border-rule2 text-ink2",
  }[props.look];
  return <span className={`inline-block rounded border px-1 text-xs leading-5 whitespace-nowrap ${look}`}>{props.children}</span>;
}

/** Suchtext in einer Zeile? (Groß-/Kleinschreibung egal) */
export function passt(q: string, ...felder: (string | null | undefined)[]): boolean {
  const s = q.trim().toLowerCase();
  return !s || felder.some((f) => (f ?? "").toLowerCase().includes(s));
}
