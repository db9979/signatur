// Spieldaten: Schalter für die Einstellungen, einmaliger Hinweis beim ersten Start, kurzer Datenschutzhinweis.
import { useEffect, useState } from "react";
import { flush, loadPref, savePref, type SpieldatenPref } from "../spieldaten.ts";
import { Button, Chip } from "./ui.tsx";

function usePref(): [SpieldatenPref, (p: SpieldatenPref) => void] {
  const [p, setP] = useState(loadPref);
  useEffect(() => {
    const on = () => setP(loadPref());
    window.addEventListener("signatur:spieldaten", on);
    return () => window.removeEventListener("signatur:spieldaten", on);
  }, []);
  return [p, (n) => (savePref(n), setP(n))];
}

/** Was gesammelt wird – für „Mehr erfahren“, Einstellungen und Konto. */
export function Datenschutz() {
  return (
    <div className="grid gap-1 text-xs text-ink2" data-testid="datenschutz">
      <p>
        <b>Spieldaten</b> (abschaltbar): je Fahrt Version, Regelversion, Modus, Schiff, Stufe, Mission, Schauplatz, Ergebnis, Züge, ob abgebrochen, höchste Kette, Punkte und der Tag. Ohne Konto, ohne IP-Adresse, ohne Befehle und ohne
        Startwert – niemand kann eine Fahrt einer Person zuordnen. Sie helfen, Missionen fair einzustellen.
      </p>
      <p>
        <b>Konto</b> (freiwillig): E-Mail, Kapitänsname, eingereichte Fahrten und der abgeglichene Spielstand. „Konto löschen“ entfernt alles davon. Ohne Konto bleibt der Spielstand nur in diesem Browser.
      </p>
    </div>
  );
}

/** Schalter in den Einstellungen. */
export function SpieldatenSchalter() {
  const [p, set] = usePref();
  const [more, setMore] = useState(false);
  return (
    <div className="grid gap-1">
      <Chip on={p.on} label="Spieldaten teilen" hint="anonym, hilft bei der Balance" onClick={() => set({ ...p, on: !p.on, noticeSeen: true })} testId="spieldaten-schalter" />
      <button type="button" className="justify-self-start text-xs text-accent underline" onClick={() => setMore(!more)} data-testid="datenschutz-mehr">
        {more ? "Weniger" : "Datenschutz – mehr erfahren"}
      </button>
      {more && <Datenschutz />}
    </div>
  );
}

/** Einmaliger, freundlicher Hinweis beim ersten Start (im Fluss der Seite, verdeckt nichts). */
export function SpieldatenHinweis(props: { show: boolean }) {
  const [p, set] = usePref();
  const [more, setMore] = useState(false);
  useEffect(() => {
    void flush(); // Gepuffertes vom letzten Mal schicken
    const on = () => void flush();
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, []);
  if (p.noticeSeen || !props.show) return null;
  return (
    <div className="px-3">
    <aside className="mx-auto mt-3 grid max-w-3xl gap-2 rounded-xl border border-rule bg-card p-3" data-testid="spieldaten-hinweis" aria-label="Hinweis zu Spieldaten">
      <p className="text-sm">
        Ahoi! Damit Missionen fair bleiben, schickt Signatur nach jeder Fahrt ein paar <b>anonyme Spieldaten</b> (Schiff, Mission, Ergebnis, Züge …) – ohne Konto, ohne IP-Adresse. Du kannst das jederzeit in den Einstellungen abschalten.
      </p>
      {more && <Datenschutz />}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => set({ on: true, noticeSeen: true })} testId="spieldaten-ok">
          Einverstanden
        </Button>
        <Button kind="ghost" onClick={() => setMore(!more)} testId="spieldaten-mehr">
          {more ? "Weniger" : "Mehr erfahren"}
        </Button>
        <Button kind="ghost" onClick={() => set({ on: false, noticeSeen: true })} testId="spieldaten-aus">
          Abschalten
        </Button>
      </div>
    </aside>
    </div>
  );
}
