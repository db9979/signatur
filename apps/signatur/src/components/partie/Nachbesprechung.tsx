// Nachbesprechung einer Partie: Ausgang, Wertung beider Seiten, beide Sichten – die Fahrt des Gejagten mit der wahren
// Lage Zug für Zug (Gegnersicht wie im Solo) und das Lagebild des Jägers (seine Kontakte, Meldungen, Befehle je Zug,
// Scheinmeldungen). Revanche mit getauschten Rollen per Knopfdruck.
import { useMemo, useState } from "react";
import type { Rolle } from "../../core.ts";
import { RULES, buildDebrief, turnsOf } from "../../core.ts";
import type { Nachbesprechung as NB, PartieAnsicht } from "../../konto/partien.ts";
import { rollenName } from "../../konto/partien.ts";
import { ChainChart } from "../ChainChart.tsx";
import { EnemyReplay } from "../EnemyReplay.tsx";
import { WahreLage } from "../nachbesprechung/WahreLage.tsx";
import { Button, Card, Segmented } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../layout/Geruest.tsx";
import { Lagekarte } from "./Lagekarte.tsx";
import { JaegerMeldungen } from "./JaegerLage.tsx";

const GRUND: Record<string, string> = {
  ziel: "Das Schiff hat sein Ziel erreicht.",
  versenkt: "Das Schiff wurde versenkt.",
  zeit: "Die Zeit lief ab – der Durchbruch ist gescheitert.",
  aufgabe: "Aufgegeben.",
  abbruch: "Vom Admin abgebrochen – ohne Wertung.",
  regeln: "Wegen einer Regeländerung ohne Wertung beendet.",
};

function Wertung({ titel, w, sieger }: { titel: string; w: NB["wertung"]["jaeger"]; sieger: boolean }) {
  return (
    <div className={`rounded-lg border px-2.5 py-2 ${sieger ? "border-moos bg-moos-bg" : "border-rule bg-card"}`}>
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">
          {titel}
          {sieger ? " · Sieg" : ""}
        </span>
        <span className="font-mono text-lg font-semibold">{w.summe}</span>
      </div>
      <ul className="mt-1 grid gap-0.5 text-sm">
        {w.zeilen.map((z, i) => (
          <li key={i} className="flex justify-between gap-2">
            <span className="text-ink2">{z.label}</span>
            <span className="font-mono">{z.points > 0 ? `+${z.points}` : z.points}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PartieNachbesprechung(p: { a: PartieAnsicht; onBack: () => void; onRevanche: () => void; onAnnehmen: (code: string) => void; busy: boolean }) {
  const e = p.a.ende as NB;
  const s = e.spiel;
  const d = useMemo(() => buildDebrief(s, RULES), [s]);
  const [sicht, setSicht] = useState<"gejagter" | "jaeger" | "wahr">(p.a.rolle === "jaeger" ? "jaeger" : "gejagter");
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  const me: Rolle = p.a.rolle;
  const won = e.sieger === me;
  const art = p.a.art;
  const titel = e.sieger === null ? "Ohne Wertung" : won ? `Sieg als ${rollenName(art, me)}` : `Niederlage als ${rollenName(art, me)}`;
  const rv = p.a.revanche;
  const revanche = rv ? (
    rv.vonMir ? (
      <p className="text-sm text-ink2" data-testid="revanche-gesendet">
        Revanche angeboten{rv.code ? ` (Code ${rv.code})` : ""} – {rv.status === "offen" ? "wartet auf Annahme." : rv.status === "laufend" ? "läuft." : rv.status}
      </p>
    ) : rv.status === "offen" && rv.code ? (
      <Button onClick={() => p.onAnnehmen(rv.code as string)} disabled={p.busy} testId="revanche-annehmen">
        Revanche annehmen (Rollen getauscht)
      </Button>
    ) : (
      <p className="text-sm text-ink2">Revanche: {rv.status}</p>
    )
  ) : (
    <Button onClick={p.onRevanche} disabled={p.busy || !p.a.gegner} testId="revanche">
      Revanche – Rollen tauschen
    </Button>
  );
  const kopf = (
    <div className="grid gap-2">
      <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} kicker={`Partie gegen ${p.a.gegner ?? "?"} · Nachbesprechung`} title={titel} testId="partie-ergebnis" />
      <p className="px-1 text-sm">{GRUND[e.grund ?? ""] ?? ""}{e.aufgegeben ? ` (${rollenName(art, e.aufgegeben)})` : ""}</p>
      {e.wertung.gewertet && (
        <div className="grid gap-2 sm:grid-cols-2" data-testid="wertung-beide">
          <Wertung titel={rollenName(art, "jaeger")} w={e.wertung.jaeger} sieger={e.sieger === "jaeger"} />
          <Wertung titel={rollenName(art, "gejagter")} w={e.wertung.gejagter} sieger={e.sieger === "gejagter"} />
        </div>
      )}
      <div className="grid gap-2">{revanche}</div>
    </div>
  );
  const umschalter = (
    <Segmented<"gejagter" | "jaeger" | "wahr">
      label="Sicht"
      value={sicht}
      onChange={setSicht}
      testId="sicht-umschalter"
      options={[
        { value: "gejagter", label: "Fahrt des Gejagten", hint: "wahre Lage Zug für Zug" },
        { value: "jaeger", label: "Lagebild des Jägers", hint: "was die Küste wusste" },
        { value: "wahr", label: "Aufstellung", hint: "wahre Lage, Lagebrief-Fehler" },
      ]}
    />
  );
  const jaegerSicht = (
    <div className={pc ? "grid grid-cols-[minmax(0,1fr)_340px] gap-3" : "grid gap-3"}>
      <div style={{ height: pc ? `calc(${RESTHOEHE} - 14rem)` : "60svh" }}>
        <Lagekarte
          map={e.jaeger.map}
          env={e.jaeger.env}
          start={e.jaeger.start}
          einheiten={e.jaeger.einheiten}
          kontakte={e.jaeger.kontakte.map((k) => ({ ...k, alt: 0 }))}
          label="Lagebild des Jägers am Ende: alle Kontakte"
          testId="nb-jaeger-karte"
        />
      </div>
      <div className="grid content-start gap-3">
        <Card title="Befehle des Jägers je Zug">
          <ol className="grid gap-0.5 text-sm" data-testid="jaeger-befehle-liste">
            {e.zuege.map((z) => (
              <li key={z.zug}>
                <span className="font-mono text-xs text-ink2">Z{z.zug}</span> {z.jaeger.join(", ")}
                {z.autoGejagt ? " · Gejagter: Frist verstrichen" : ""}
              </li>
            ))}
          </ol>
          {e.schein.length > 0 && <p className="mt-2 text-sm">Scheinmeldungen: {e.schein.map((x) => `Zug ${x.zug}`).join(", ")}.</p>}
        </Card>
        <JaegerMeldungen sicht={e.jaeger} />
      </div>
    </div>
  );
  return (
    <div className={pc ? "mx-auto grid max-w-[1600px] gap-3 p-3" : "mx-auto grid max-w-3xl gap-3 p-3"} data-testid="partie-nachbesprechung">
      {kopf}
      {umschalter}
      {sicht === "gejagter" && (
        <>
          <EnemyReplay state={s} debrief={d} height={pc ? `calc(${RESTHOEHE} - 14rem)` : undefined} />
          <Card title="Kettenverlauf">
            <ChainChart series={d.chains} turns={turnsOf(s, RULES)} />
          </Card>
        </>
      )}
      {sicht === "jaeger" && jaegerSicht}
      {sicht === "wahr" && <WahreLage s={s} d={d} />}
    </div>
  );
}
