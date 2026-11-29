// Einsatzbefehl im Funkspruch-Stil (Lagebrief und Auftrag-Tafel): Kopf mit Zeitgruppe, Stab und Rufname, dann
// LAGE, AUFTRAG, DURCHFÜHRUNG, BESONDERES. Nur Spielerwissen (orderText aus dem Kern; nie die wahre Lage).
import type { GameState } from "../../core.ts";
import { RULES, orderText } from "../../core.ts";

export function OrderCard({ state, compact }: { state: GameState; compact?: boolean }) {
  const o = orderText(state, RULES);
  const n = o.namen;
  const row = (label: string, text: string, testId?: string) => (
    <div className="grid gap-0.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-2" data-testid={testId}>
      <dt className="font-mono text-xs font-bold uppercase tracking-widest text-messing">{label}</dt>
      <dd className="text-sm leading-snug">{text}</dd>
    </div>
  );
  return (
    <section className={`rounded-xl border border-rule2 bg-card ${compact ? "p-2" : "p-3"}`} data-testid="einsatzbefehl" aria-label="Einsatzbefehl">
      <div className="border-b border-dashed border-rule2 pb-1.5 font-mono text-xs leading-relaxed text-ink2">
        <div>
          FUNKSPRUCH · {o.zeitgruppe} · VON {n.stab.toUpperCase()}
        </div>
        <div>
          AN {n.schiff.toUpperCase()} ({n.rufname}) · OPERATION {n.deckname.toUpperCase()}
        </div>
      </div>
      <dl className="mt-2 grid gap-2">
        {row("1. Lage", o.lage, "befehl-lage")}
        {row("2. Auftrag", o.auftrag, "befehl-auftrag")}
        {row("3. Durchführung", o.durchfuehrung)}
        {row("4. Besonderes", o.besonderes.join(" "), "befehl-besonderes")}
      </dl>
      {!compact && <p className="mt-2 text-right font-mono text-xs text-ink2">– ENDE –</p>}
    </section>
  );
}
