// Admin-Bereich (nur für Admins sichtbar; der Server prüft die Rechte bei jedem Aufruf selbst). Am PC Navigation links
// (Spieler, Codes, E-Mail, Fahrten, Partien, Statistik, Fehler, Betrieb) und Tabellen rechts; am Handy Umschalter oben und Karten.
import { useState } from "react";
import { AdminBetrieb, AdminFahrten, AdminMail } from "../components/admin/Betrieb.tsx";
import { AdminCodes, AdminSpieler } from "../components/admin/Spieler.tsx";
import { AdminStatistik } from "../components/admin/Statistik.tsx";
import { AdminPartien } from "../components/admin/Partien.tsx";
import { AdminFehler } from "../components/admin/Fehler.tsx";
import { Dot, Segmented, choiceLook } from "../components/ui.tsx";
import { SeitenKopf } from "../components/seiten/Kopf.tsx";
import { useGroesse, useKopfHoehe } from "../components/layout/Geruest.tsx";

type Tab = "spieler" | "codes" | "mail" | "fahrten" | "partien" | "statistik" | "fehler" | "betrieb";

const TABS: { value: Tab; label: string; hint: string }[] = [
  { value: "spieler", label: "Spieler", hint: "suchen, sperren, bearbeiten" },
  { value: "codes", label: "Codes", hint: "Einladungen anlegen und sperren" },
  { value: "mail", label: "E-Mail", hint: "SMTP, Testmail, Protokoll" },
  { value: "fahrten", label: "Fahrten", hint: "eingereichte Fahrten" },
  { value: "partien", label: "Partien", hint: "laufende sehen, abbrechen" },
  { value: "statistik", label: "Statistik", hint: "Spieldaten gegen Simulation" },
  { value: "fehler", label: "Fehler", hint: "Fehlerberichte der App" },
  { value: "betrieb", label: "Betrieb", hint: "Überwachung, Datenbank, Sicherung" },
];

function Nav(props: { value: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav aria-label="Admin-Bereiche">
      <div role="radiogroup" aria-label="Bereich" className="grid gap-1" data-testid="admin-tabs">
        {TABS.map((t) => {
          const on = t.value === props.value;
          return (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => props.onChange(t.value)}
              className={`min-h-11 rounded-lg border px-3 py-1.5 text-left leading-tight ${on ? choiceLook(true) : "border-transparent text-ink hover:border-rule hover:bg-card"}`}
            >
              <span className="flex items-center gap-1.5 font-semibold">
                <Dot on={on} />
                {t.label}
              </span>
              <span className="block pl-5 text-xs text-ink2">{t.hint}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function AdminScreen(props: { onBack: () => void; onView: (runId: number) => void }) {
  const [tab, setTab] = useState<Tab>("spieler");
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  const body = (
    <div className="grid min-w-0 grid-cols-1 content-start gap-3">
      {tab === "spieler" && <AdminSpieler />}
      {tab === "codes" && <AdminCodes />}
      {tab === "mail" && <AdminMail />}
      {tab === "fahrten" && <AdminFahrten onView={props.onView} />}
      {tab === "partien" && <AdminPartien />}
      {tab === "statistik" && <AdminStatistik />}
      {tab === "fehler" && <AdminFehler />}
      {tab === "betrieb" && <AdminBetrieb />}
    </div>
  );
  if (pc)
    return (
      <div className="mx-auto grid max-w-[1600px] grid-cols-[220px_minmax(0,1fr)] items-start gap-4 p-3" data-testid="admin">
        <aside className="sticky grid content-start gap-3" style={{ top: "calc(var(--sg-head-h, 56px) + 0.75rem)" }}>
          <SeitenKopf back={{ label: "Konto", onClick: props.onBack }} title="Admin-Bereich" />
          <Nav value={tab} onChange={setTab} />
        </aside>
        {body}
      </div>
    );
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-3" data-testid="admin">
      <SeitenKopf back={{ label: "Konto", onClick: props.onBack }} title="Admin-Bereich" />
      <Segmented<Tab> label="Bereich" value={tab} onChange={setTab} compact columns={4} testId="admin-tabs" options={TABS.map(({ value, label }) => ({ value, label }))} />
      {body}
    </div>
  );
}
