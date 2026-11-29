// 0.8.0 Gemeinsam: Nachrichten an den Partner – Vorlagen („Gehe still“, „Störe Radar 030“, „Brauche Fla-Schutz“ …)
// und Freitext (höchstens 200 Zeichen; der Server kürzt und filtert). Alles wird nur als Text angezeigt (React maskiert,
// kein HTML). Fremde Nachrichten lassen sich melden (der Admin sieht sie). Neue Nachrichten holt die Leiste alle
// 10 Sekunden.
import { useEffect, useRef, useState } from "react";
import type { NachrichtVorlage } from "../../core.ts";
import { NACHRICHT_VORLAGEN, PARTIE } from "../../core.ts";
import type { Nachricht } from "../../konto/partien.ts";
import { partien } from "../../konto/partien.ts";
import { Button, Confirm } from "../ui.tsx";

export function Nachrichten(p: { id: number; start: Nachricht[]; aktiv: boolean; onNeu?: (n: number) => void }) {
  const [list, setList] = useState<Nachricht[]>(p.start);
  const [text, setText] = useState("");
  const [peilung, setPeilung] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [melden, setMelden] = useState<Nachricht | null>(null);
  const box = useRef<HTMLOListElement>(null);
  const onNeu = useRef(p.onNeu);
  onNeu.current = p.onNeu;
  useEffect(() => {
    const t = window.setInterval(() => {
      partien.nachrichten(p.id).then((r) => setList(r.nachrichten), () => undefined);
    }, 10000);
    return () => window.clearInterval(t);
  }, [p.id]);
  useEffect(() => {
    onNeu.current?.(list.filter((m) => !m.eigene).length);
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [list]);
  const send = async (n: { vorlage: NachrichtVorlage; peilung?: number } | { text: string }) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await partien.sende(p.id, n);
      setList((l) => [...l, r.nachricht]);
      if ("text" in n) setText("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const max = PARTIE.gemeinsam.nachricht;
  return (
    <section className="grid gap-2" aria-label="Nachrichten an den Partner" data-testid="nachrichten">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">Funk mit dem Partner</h2>
      <ol ref={box} className="grid max-h-48 gap-1 overflow-y-auto overscroll-contain text-sm" aria-live="polite" data-testid="nachrichten-liste">
        {!list.length && <li className="text-ink2">Noch keine Nachrichten.</li>}
        {list.map((m) => (
          <li key={m.id} className={`grid gap-0.5 rounded-lg border px-2 py-1 ${m.eigene ? "border-rule bg-inset" : "border-moos/50 bg-card"}`} data-testid="nachricht">
            <span className="flex items-baseline justify-between gap-2 text-[12px] text-ink2">
              <span>
                {m.eigene ? "Du" : `Kapitän ${m.von ?? "?"}`} · Zug {m.zug}
              </span>
              {!m.eigene &&
                (m.gemeldet ? (
                  <span>gemeldet</span>
                ) : (
                  <button type="button" className="min-h-8 px-1 underline" onClick={() => setMelden(m)} data-testid="nachricht-melden">
                    Melden
                  </button>
                ))}
            </span>
            <span className="break-words">{m.text}</span>
          </li>
        ))}
      </ol>
      {p.aktiv && (
        <>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Vorlagen">
            {(Object.keys(NACHRICHT_VORLAGEN) as NachrichtVorlage[]).map((v) => (
              <button
                key={v}
                type="button"
                disabled={busy}
                onClick={() => void send(NACHRICHT_VORLAGEN[v].peilung ? { vorlage: v, peilung } : { vorlage: v })}
                className="min-h-9 rounded-full border border-rule2 bg-card px-2.5 text-xs font-semibold disabled:opacity-50"
                data-testid={`vorlage-${v}`}
              >
                {NACHRICHT_VORLAGEN[v].text}
                {NACHRICHT_VORLAGEN[v].peilung ? ` ${String(peilung).padStart(3, "0")}` : ""}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-ink2">
            Peilung für Vorlagen
            <input type="number" min={0} max={350} step={10} value={peilung} onChange={(e) => setPeilung(Math.max(0, Math.min(359, Math.round(Number(e.target.value) || 0))))} className="min-h-9 w-20 rounded border border-rule2 bg-card px-2 font-mono text-ink" data-testid="vorlage-peilung" />
          </label>
          <form
            className="grid gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) void send({ text });
            }}
          >
            <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, max))} maxLength={max} rows={2} placeholder="Freitext an den Partner" className="w-full resize-none rounded-lg border border-rule2 bg-card px-2 py-1 text-sm" data-testid="nachricht-text" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] text-ink2">
                {[...text].length}/{max}
              </span>
              <Button kind="ghost" disabled={busy || !text.trim()} onClick={() => text.trim() && void send({ text })} testId="nachricht-senden">
                Senden
              </Button>
            </div>
          </form>
        </>
      )}
      {err && <p className="text-xs text-siegel" data-testid="nachricht-fehler">{err}</p>}
      <Confirm
        open={!!melden}
        title="Nachricht melden?"
        text="Die Nachricht geht an die Verwaltung des Spiels. Melde nur, was beleidigt oder nicht in eine Partie gehört."
        yes="Melden"
        no="Abbrechen"
        danger
        onYes={() => {
          const m = melden;
          setMelden(null);
          if (m)
            partien.melde(p.id, m.id).then(
              () => setList((l) => l.map((x) => (x.id === m.id ? { ...x, gemeldet: true } : x))),
              (e: Error) => setErr(e.message),
            );
        }}
        onNo={() => setMelden(null)}
      />
    </section>
  );
}
