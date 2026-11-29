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
        waiting={busy ? "Befehl wird übermittelt …" : waiting ? `Zug ${p.lage.turn} abgegeben – warte auf ${p.gegner ?? "den Gegner"} (oben „Ändern“).` : null}
      />
      {/* Partie-Leiste in der Kopfzeile (zwischen Logo und Menü), damit Lageband und Karte frei bleiben */}
      <div className="pointer-events-none fixed right-14 top-0 z-40 flex items-center justify-end gap-1 text-head-ink" style={{ left: "7.5rem", height: "var(--sg-head-h, 56px)" }}>
        <div className="pointer-events-auto flex min-w-0 items-center gap-1 text-sm" role="status" data-testid={err ? "partie-fehler" : waiting ? "warte-auf-gegner" : "partie-leiste"}>
          <button type="button" className="min-h-11 shrink-0 rounded-lg px-1.5 font-semibold" onClick={p.onBack} data-testid="zurueck">
            <span aria-hidden="true">◀</span> Partien
          </button>
          {err ? (
            <span className="truncate text-xs text-[#f2b8a8]">{err}</span>
          ) : waiting ? (
            <>
              <span className="hidden truncate text-xs opacity-80 sm:inline">Warte auf Gegner · {p.frist}</span>
              <button type="button" className="min-h-11 shrink-0 rounded-lg border border-current/40 px-2 font-semibold" onClick={() => setAendern(true)} data-testid="befehl-aendern" title="Befehl ändern, solange der Gegner nicht abgegeben hat">
                Ändern
              </button>
            </>
          ) : (
            <>
              <span className="hidden truncate text-xs opacity-80 sm:inline">{p.frist}</span>
              <button type="button" className="min-h-11 shrink-0 rounded-lg px-1.5 text-xs underline opacity-80" onClick={p.onAufgeben} data-testid="aufgeben">
                Aufgeben
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
