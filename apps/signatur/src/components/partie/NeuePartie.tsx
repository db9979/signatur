// Partie anlegen: Gegner per Kapitänsname (bekommt eine Einladung per Mail/Push) oder per Link/Code zum Weitergeben,
// Stufe, Zugfrist (1/12/24/72 h, Standard 24), Rolle (Jäger, Gejagter, Zufall), Schauplatz. Danach Link und Code.
import { useState } from "react";
import type { Difficulty, Rolle, TheaterKey } from "../../core.ts";
import { PARTIE, RULES } from "../../core.ts";
import type { NeuePartie } from "../../konto/partien.ts";
import { partien } from "../../konto/partien.ts";
import { Field, Note } from "../konto/Feld.tsx";
import { Button, Card, Segmented } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { Fuss } from "../layout/Geruest.tsx";
import { shareOrCopy } from "../start/Bereiche.tsx";

export function NeuePartieSeite(p: { onBack: () => void; onDone: (id: number) => void }) {
  const [art, setArt] = useState<"name" | "link">("name");
  const [gegner, setGegner] = useState("");
  const [stufe, setStufe] = useState<Difficulty>("normal");
  const [frist, setFrist] = useState<NeuePartie["frist"]>(24);
  const [rolle, setRolle] = useState<Rolle | "zufall">("zufall");
  const [ort, setOrt] = useState<TheaterKey | "zufall">("zufall");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<{ id: number; code: string; link: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const create = async () => {
    setBusy(true);
    setErr(null);
    try {
      setMade(await partien.neu({ stufe, frist, rolle, schauplatz: ort, ...(art === "name" ? { gegner: gegner.trim() } : {}) }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (made)
    return (
      <div className="mx-auto grid max-w-xl gap-3 p-3" data-testid="partie-angelegt">
        <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} title="Einladung verschickt" />
        <Card>
          <p className="text-sm">{art === "name" ? `Kapitän ${gegner.trim()} bekommt die Einladung per Mail oder Push (je nach Einstellung).` : "Gib Link oder Code an deinen Gegner weiter."} Gültig 7 Tage.</p>
          <p className="mt-3 text-center font-mono text-3xl font-bold tracking-[0.3em]" data-testid="einladung-code-anzeige">
            {made.code}
          </p>
          <p className="mt-2 break-all text-center text-sm text-ink2" data-testid="einladung-link">
            {made.link}
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button kind="ghost" onClick={async () => setCopied(await shareOrCopy(`Signatur – Jäger gegen Gejagten: ${made.link} (Code ${made.code})`))} testId="einladung-teilen">
              {copied === "kopiert" ? "Kopiert" : copied === "geteilt" ? "Geteilt" : "Link teilen"}
            </Button>
            <Button onClick={() => p.onDone(made.id)} testId="zu-den-partien">
              Zu den Partien
            </Button>
          </div>
        </Card>
      </div>
    );
  return (
    <div className="mx-auto grid max-w-3xl gap-3 p-3 pb-0" data-testid="partie-anlegen">
      <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} title="Neue Partie" kicker="Jäger gegen Gejagten" />
      <Card title="Gegner">
        <Segmented<"name" | "link"> label="Einladen" value={art} onChange={setArt} options={[{ value: "name", label: "Per Kapitänsname" }, { value: "link", label: "Per Link oder Code" }]} testId="einladen-art" />
        {art === "name" && (
          <div className="mt-2">
            <Field label="Kapitänsname" value={gegner} onChange={setGegner} maxLength={20} testId="gegner-name" hint="Der Name, mit dem dein Gegner im Spiel angemeldet ist." />
          </div>
        )}
      </Card>
      <Card title="Regeln">
        <div className="grid gap-3">
          <Segmented<Difficulty> label="Stufe" value={stufe} onChange={setStufe} testId="partie-stufe" options={(["leicht", "normal", "schwer"] as const).map((d) => ({ value: d, label: d[0]?.toUpperCase() + d.slice(1), hint: `${PARTIE.punkte[d]} Aufstellungspunkte` }))} />
          <Segmented<string> label="Zugfrist" value={String(frist)} onChange={(v) => setFrist(Number(v) as NeuePartie["frist"])} testId="partie-frist" options={[1, 12, 24, 72].map((h) => ({ value: String(h), label: `${h} h`, hint: h === 24 ? "Standard" : undefined }))} />
          <Segmented<Rolle | "zufall"> label="Deine Rolle" value={rolle} onChange={setRolle} testId="partie-rolle" options={[{ value: "jaeger", label: "Jäger", hint: "führt die Küste" }, { value: "gejagter", label: "Gejagter", hint: "fährt das Schiff" }, { value: "zufall", label: "Zufall" }]} />
          <Segmented<TheaterKey | "zufall"> label="Schauplatz" value={ort} onChange={setOrt} testId="partie-ort" compact options={[...PARTIE.schauplaetze.map((t) => ({ value: t, label: RULES.theaters[t].place })), { value: "zufall" as const, label: "Zufall" }]} />
          <p className="text-xs text-ink2">Läuft die Frist ab, wird der Zug gegeben: Gejagter hält seine Haltung ohne Bewegung, der Jäger handelt nach Dienstvorschrift (KI). Nach 3 verpassten Zügen gilt die Partie als aufgegeben.</p>
        </div>
      </Card>
      {err && <Note kind="fehler" testId="partie-fehler">{err}</Note>}
      <Fuss>
        <Button onClick={create} disabled={busy || (art === "name" && gegner.trim().length < 3)} className="w-full" testId="partie-anlegen-senden">
          {art === "name" ? "Einladen" : "Einladung erstellen"}
        </Button>
      </Fuss>
    </div>
  );
}
