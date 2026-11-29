// Einladung annehmen (Link /einladung/CODE öffnet das Spiel hier): wer lädt ein, welche Rolle, Stufe, Frist,
// Schauplatz. Annehmen oder ablehnen (mit Rückfrage). Ohne Anmeldung: Hinweis und Weg zum Konto.
import { useEffect, useState } from "react";
import { RULES } from "../../core.ts";
import type { EinladungInfo } from "../../konto/partien.ts";
import { ART_NAME, MISSION_NAME, STUFEN_NAME, fristRest, partien, rollenName } from "../../konto/partien.ts";

const ROLLEN_TEXT: Record<string, string> = { jaeger: "du führst die Küste", gejagter: "du fährst das Schiff", geleitschutz: "du fährst den Geleitschutz", partner: "du fährst als Partner" };
import { ApiError } from "../../konto/api.ts";
import { Note } from "../konto/Feld.tsx";
import { Button, Card, Confirm } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";

export function EinladungSeite(p: { code: string; loggedIn: boolean; onBack: () => void; onLogin: () => void; onAccepted: (id: number) => void }) {
  const [info, setInfo] = useState<EinladungInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!p.loggedIn) return;
    partien.einladung(p.code).then(setInfo, (e: Error) => setErr(e instanceof ApiError && e.status === 404 ? "Diese Einladung gibt es nicht." : e.message));
  }, [p.code, p.loggedIn]);
  const accept = async () => {
    setBusy(true);
    try {
      const r = await partien.annehmen(p.code);
      p.onAccepted(r.id);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const decline = async () => {
    setAsk(false);
    try {
      await partien.ablehnen(p.code);
      p.onBack();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3" data-testid="einladung">
      <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} kicker={`Einladung · Code ${p.code}`} title={info?.revanche ? "Revanche!" : info?.art === "gemeinsam" ? "Gemeinsame Fahrt" : "Herausforderung"} />
      {!p.loggedIn && (
        <Card>
          <p className="text-sm">Partien brauchen ein Konto. Melde dich an – danach öffnet sich die Einladung wieder.</p>
          <Button className="mt-2 w-full" onClick={p.onLogin} testId="einladung-anmelden">
            Anmelden
          </Button>
        </Card>
      )}
      {err && <Note kind="fehler" testId="einladung-fehler">{err}</Note>}
      {info && (
        <Card>
          <p className="text-lg">
            <b>Kapitän {info.von ?? "?"}</b> {info.revanche ? "will Revanche – mit getauschten Rollen." : info.art === "gemeinsam" ? `sucht einen Partner: ${ART_NAME.gemeinsam}.` : `fordert dich heraus: ${ART_NAME[info.art ?? "jagd"]}.`}
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink2">Deine Rolle</dt>
            <dd className="font-semibold" data-testid="einladung-rolle">
              {rollenName(info.art, info.rolle)} – {info.art === "ujagd" && info.rolle === "gejagter" ? "du fährst das U-Boot" : ROLLEN_TEXT[info.rolle]}
            </dd>
            <dt className="text-ink2">Mission</dt>
            <dd>{MISSION_NAME[info.mission] ?? info.mission}</dd>
            <dt className="text-ink2">Stufe</dt>
            <dd>{STUFEN_NAME[info.stufe]}</dd>
            <dt className="text-ink2">Schauplatz</dt>
            <dd>{RULES.theaters[info.schauplatz]?.place ?? info.schauplatz}</dd>
            <dt className="text-ink2">Zugfrist</dt>
            <dd>{info.frist} h</dd>
            <dt className="text-ink2">Gültig</dt>
            <dd>{info.offen ? fristRest(info.ablauf) : "nicht mehr offen"}</dd>
          </dl>
          {info.eigene ? (
            <p className="mt-3 text-sm text-ink2">Das ist deine eigene Einladung – schick den Link weiter.</p>
          ) : !info.fuerMich ? (
            <p className="mt-3 text-sm text-ink2">Diese Einladung gilt einem anderen Kapitän.</p>
          ) : info.offen ? (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button kind="ghost" onClick={() => setAsk(true)} testId="einladung-ablehnen">
                Ablehnen
              </Button>
              <Button onClick={accept} disabled={busy} testId="einladung-annehmen">
                Annehmen
              </Button>
            </div>
          ) : null}
        </Card>
      )}
      <Confirm open={ask} title="Einladung ablehnen?" text="Die Einladung wird geschlossen; wer eingeladen hat, sieht, dass du abgelehnt hast." yes="Ablehnen" no="Zurück" danger onYes={decline} onNo={() => setAsk(false)} />
    </div>
  );
}
