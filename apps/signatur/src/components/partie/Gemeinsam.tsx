// 0.8.0 Gemeinsam gegen die KI: Zug eines Partners – die bekannte Fahrtansicht (PlayScreen) auf der eigenen,
// bereinigten Fahrt, dazu der Partner auf der Karte (mit Fla-Schirm), Partnerstatus, Datenlink-Schalter (Abstrahlung +1,
// gemeinsames Lagebild nur wenn beide senden), Fla-Schirm (nur Geleitschutz) und die Nachrichtenleiste. PC: alles in den
// Spalten (Lage links, Befehle rechts), Handy: ausklappbare Leiste „Partner · Funk“ über der Karte. Kein Seiten-Scrollen.
import { useEffect, useState } from "react";
import type { GemeinsamBefehl, GemeinsamSicht, Orders } from "../../core.ts";
import { PARTIE, RULES, defaultOrders } from "../../core.ts";
import type { Nachricht } from "../../konto/partien.ts";
import { ROLLEN_NAME, partien } from "../../konto/partien.ts";
import { PlayScreen } from "../../screens/PlayScreen.tsx";
import { Chip } from "../ui.tsx";
import { Nachrichten } from "./Nachrichten.tsx";

const STATUS: Record<string, string> = { laufend: "in Fahrt", durchbruch: "am Ziel", versenkt: "versenkt", zeit: "Zeit abgelaufen", verloren: "Versorger verloren" };
const TIEFE: Record<string, string> = { aufgetaucht: "aufgetaucht", sehrohr: "Sehrohrtiefe", tief: "tief" };

export function PartnerStatus({ g, name }: { g: GemeinsamSicht; name: string | null }) {
  const p = g.partner;
  return (
    <section className="grid gap-1 rounded-lg border border-moos/60 bg-moos-bg px-2 py-1.5 text-sm" aria-label="Partner" data-testid="partner-status">
      <span className="flex items-baseline justify-between gap-2">
        <b>
          {ROLLEN_NAME[p.rolle]}: Kapitän {name ?? "?"}
        </b>
        <span className="text-xs">{STATUS[p.status] ?? p.status}</span>
      </span>
      <span className="text-ink2">
        {p.cls ? RULES.classes[p.cls].name : "Schiff"} · Rumpf {p.hull}/{p.hullMax}
        {p.depth ? ` · ${TIEFE[p.depth]}` : ""}
        {p.cls !== "uboot" ? ` · Fla-FK ${p.flaFk}` : ""}
        {p.versorger ? ` · Versorger ${p.versorger.hull}/${p.versorger.hullMax}` : ""}
      </span>
      <span className="text-xs text-ink2" data-testid="datenlink-stand">
        Datenlink: {g.link ? "gemeinsames Lagebild (letzter Zug)" : p.datenlink ? "Partner sendet – du nicht" : g.eigenerLink ? "nur du sendest" : "aus – jeder sieht nur seins"}
      </span>
      <span className={`text-xs ${g.schirm.aktiv ? "text-moos" : "text-ink2"}`} data-testid="schirm-stand">
        Fla-Schirm: {g.schirm.abstand} Hex Abstand {g.schirm.aktiv ? `– in Reichweite (≤ ${g.schirm.reichweite})` : `– außer Reichweite (≤ ${g.schirm.reichweite})`}
      </span>
    </section>
  );
}

export function GemeinsamZug(p: {
  id: number;
  sicht: GemeinsamSicht;
  nachrichten: Nachricht[];
  teaching: boolean;
  abgegeben: boolean;
  eigene: GemeinsamBefehl | null;
  partnerName: string | null;
  frist: string;
  onSend: (b: GemeinsamBefehl) => Promise<void>;
  onBack: () => void;
  onAufgeben: () => void;
}) {
  const g = p.sicht;
  const lage = g.lage;
  const last = lage.log[lage.log.length - 1]?.orders;
  const [orders, setOrders] = useState<Orders>(() => p.eigene?.orders ?? (last ? { ...last, path: [], gunTarget: null, heli: false, fightFire: false, repair: false, waffe: null, torpedoTarget: null } : defaultOrders()));
  const [schirm, setSchirm] = useState<boolean>(p.eigene?.schirm ?? g.schirm.gehalten);
  const [aendern, setAendern] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leiste, setLeiste] = useState(false);
  const [gelesen, setGelesen] = useState(() => p.nachrichten.filter((m) => !m.eigene).length);
  const [fremd, setFremd] = useState(gelesen);
  useEffect(() => {
    setAendern(false);
    setErr(null);
  }, [lage.turn]);
  // ungelesene Nachrichten auch bei zugeklappter Leiste (Handy)
  useEffect(() => {
    const t = window.setInterval(() => partien.nachrichten(p.id).then((r) => setFremd(r.nachrichten.filter((m) => !m.eigene).length), () => undefined), 15000);
    return () => window.clearInterval(t);
  }, [p.id]);
  const sub = lage.ship.cls === "uboot";
  const tief = sub && (orders.depth ?? lage.ship.depth) === "tief";
  const linkAn = !!orders.datenlink && !tief;
  const geleitschutz = g.rolle === "geleitschutz";
  const waiting = !g.aktiv ? "Dein Schiff ist nicht mehr in Fahrt – dein Partner fährt weiter." : p.abgegeben && !aendern ? `Zug ${g.zug} abgegeben – warte auf ${p.partnerName ?? "den Partner"} (oben „Ändern“).` : null;
  const send = async (o: Orders) => {
    setBusy(true);
    setErr(null);
    try {
      await p.onSend({ orders: { ...o, datenlink: linkAn }, ...(geleitschutz ? { schirm } : {}) });
      setAendern(false);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const um = geleitschutz ? lage.ship.pos : g.partner.pos;
  const partner = {
    pos: g.partner.pos,
    heading: g.partner.heading,
    cls: g.partner.cls ?? "korvette",
    ...(g.partner.depth ? { depth: g.partner.depth } : {}),
    label: p.partnerName ?? "Partner",
    versorger: g.partner.versorger && g.partner.versorger.hull > 0 ? g.partner.versorger.pos : null,
    schirm: g.partner.status === "laufend" && g.aktiv ? { um, weite: g.schirm.reichweite, aktiv: g.schirm.aktiv && (geleitschutz ? schirm : g.schirm.gehalten) } : null,
  };
  const schalter = (
    <div className="grid gap-1.5" data-testid="gemeinsam-schalter">
      <Chip
        on={linkAn}
        label={linkAn ? "Datenlink sendet" : "Datenlink aus"}
        hint={tief ? "nur mit Mast: Sehrohrtiefe oder aufgetaucht" : `gemeinsames Lagebild, wenn beide senden · Abstrahlung +${PARTIE.gemeinsam.datenlink}`}
        disabled={tief || !!waiting}
        onClick={() => setOrders({ ...orders, datenlink: !orders.datenlink })}
        testId="datenlink"
      />
      {geleitschutz && <Chip on={schirm} label={schirm ? "Fla-Schirm hält" : "Fla-Schirm aus"} hint={`deine Fla-FK schützen auch den Partner (≤ ${PARTIE.gemeinsam.schirm} Hex)`} disabled={!!waiting} onClick={() => setSchirm(!schirm)} testId="fla-schirm-schalter" />}
    </div>
  );
  const status = <PartnerStatus g={g} name={p.partnerName} />;
  const funk = <Nachrichten id={p.id} start={p.nachrichten} aktiv={g.phase === "laufend"} onNeu={setFremd} />;
  const neu = Math.max(0, fremd - gelesen);
  const karte = (
    <>
      <div className="pointer-events-none absolute bottom-1.5 right-1.5 z-20">
        <button
          type="button"
          onClick={() => {
            setLeiste(!leiste);
            setGelesen(fremd);
          }}
          aria-expanded={leiste}
          className="pointer-events-auto min-h-11 rounded-full border border-moos bg-card/95 px-3 text-sm font-semibold shadow-sm"
          data-testid="partner-leiste-knopf"
        >
          Partner · Funk{neu ? ` (${neu})` : ""} {leiste ? "▾" : "▴"}
        </button>
      </div>
      {leiste && (
        <div className="absolute inset-x-1.5 bottom-14 top-1.5 z-40 grid content-start gap-2 overflow-y-auto overscroll-contain rounded-xl border border-rule2 bg-card p-2 shadow-lg" data-testid="partner-leiste">
          <div className="flex items-center justify-between">
            <span className="font-serif text-lg font-semibold">Partner und Funk</span>
            <button type="button" className="min-h-11 px-2 font-semibold" onClick={() => setLeiste(false)} aria-label="Leiste schließen">
              ✕
            </button>
          </div>
          {status}
          {schalter}
          {funk}
        </div>
      )}
    </>
  );
  return (
    <>
      <PlayScreen
        state={lage}
        orders={orders}
        teaching={p.teaching}
        onOrders={setOrders}
        onResolved={() => undefined}
        onSubmit={(o) => void send(o)}
        waiting={busy ? "Befehl wird übermittelt …" : waiting}
        partner={partner}
        zusatz={{ lage: <div className="grid gap-2">{status}{funk}</div>, befehle: schalter, karte }}
      />
      <div className="pointer-events-none fixed right-14 top-0 z-40 flex items-center justify-end gap-1 text-head-ink" style={{ left: "7.5rem", height: "var(--sg-head-h, 56px)" }}>
        <div className="pointer-events-auto flex min-w-0 items-center gap-1 text-sm" role="status" data-testid={err ? "partie-fehler" : waiting ? "warte-auf-gegner" : "partie-leiste"}>
          <button type="button" className="min-h-11 shrink-0 rounded-lg px-1.5 font-semibold" onClick={p.onBack} data-testid="zurueck">
            <span aria-hidden="true">◀</span> Partien
          </button>
          {err ? (
            <span className="truncate text-xs text-[#f2b8a8]">{err}</span>
          ) : waiting && g.aktiv ? (
            <>
              <span className="hidden truncate text-xs opacity-80 sm:inline">Warte auf Partner · {p.frist}</span>
              <button type="button" className="min-h-11 shrink-0 rounded-lg border border-current/40 px-2 font-semibold" onClick={() => setAendern(true)} data-testid="befehl-aendern">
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
