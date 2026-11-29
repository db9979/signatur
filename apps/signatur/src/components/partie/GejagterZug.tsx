// Zug des Gejagten: die bekannte Fahrtansicht (PlayScreen) auf dem bereinigten Spielstand des Servers. Befehle gehen
// an den Server statt in die lokale Auswertung; nach dem Abgeben „Warte auf Gegner“ (bis zur Auswertung änderbar).
import { useEffect, useState } from "react";
import type { GameState, Orders } from "../../core.ts";
import { defaultOrders } from "../../core.ts";
import { PlayScreen } from "../../screens/PlayScreen.tsx";

export function GejagterZug(p: { lage: GameState; teaching: boolean; abgegeben: boolean; eigene: Orders | null; gegner: string | null; frist: string; onSend: (o: Orders) => Promise<void>; onBack: () => void; onAufgeben: () => void }) {
  const last = p.lage.log[p.lage.log.length - 1]?.orders;
  const [orders, setOrders] = useState<Orders>(() => p.eigene ?? (last ? { ...last, path: [], gunTarget: null, heli: false, fightFire: false, repair: false } : defaultOrders()));
  const [aendern, setAendern] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setAendern(false);
    setErr(null);
  }, [p.lage.turn]);
  const waiting = p.abgegeben && !aendern;
  const send = async (o: Orders) => {
    setBusy(true);
    setErr(null);
    try {
      await p.onSend(o);
      setAendern(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PlayScreen
        state={p.lage}
        orders={orders}
        teaching={p.teaching}
        onOrders={setOrders}
        onResolved={() => undefined}
        onSubmit={(o) => void send(o)}
        waiting={busy ? "Befehl wird übermittelt …" : waiting ? `Befehl für Zug ${p.lage.turn} abgegeben – warte auf ${p.gegner ?? "den Gegner"}.` : null}
      />
      <div className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-2" style={{ top: "calc(var(--sg-head-h, 56px) + 6px)" }}>
        <div className="pointer-events-auto flex max-w-md items-center gap-1.5 rounded-full border border-rule bg-card/95 px-2 py-0.5 text-sm shadow" role="status" data-testid={err ? "partie-fehler" : waiting ? "warte-auf-gegner" : "partie-leiste"}>
          <button type="button" className="min-h-9 rounded-full px-1.5 font-semibold text-see" onClick={p.onBack} data-testid="zurueck">
            <span aria-hidden="true">◀</span> Partien
          </button>
          {err ? (
            <span className="text-siegel">{err}</span>
          ) : waiting ? (
            <>
              <span>Warte auf Gegner</span>
              <button type="button" className="min-h-9 rounded-full border border-rule2 px-2 font-semibold text-see" onClick={() => setAendern(true)} data-testid="befehl-aendern">
                Ändern
              </button>
            </>
          ) : (
            <span className="text-ink2">{p.frist}</span>
          )}
          <button type="button" className="min-h-9 rounded-full px-1.5 text-xs text-ink2 underline" onClick={p.onAufgeben} data-testid="aufgeben">
            Aufgeben
          </button>
        </div>
      </div>
    </>
  );
}
