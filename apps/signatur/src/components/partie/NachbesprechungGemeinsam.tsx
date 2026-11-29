// 0.8.0 Gemeinsam gegen die KI: Nachbesprechung – Ausgang (beide/einer/keiner am Ziel), gemeinsame Wertung (Summe beider
// Fahrten, halb, wenn nicht beide ankommen), je Schiff die wahre Lage Zug für Zug (Gegnersicht wie im Solo) und der
// Kettenverlauf, dazu je Zug Datenlink, Fla-Schirm und von der KI geführte Züge.
import { useMemo, useState } from "react";
import type { GemeinsamRolle } from "../../core.ts";
import { RULES, buildDebrief, turnsOf } from "../../core.ts";
import type { GemeinsamNachbesprechung, PartieAnsicht } from "../../konto/partien.ts";
import { MISSION_NAME, ROLLEN_NAME } from "../../konto/partien.ts";
import { ChainChart } from "../ChainChart.tsx";
import { EnemyReplay } from "../EnemyReplay.tsx";
import { Button, Card, Segmented } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../layout/Geruest.tsx";

const ERFUELLT: Record<string, string> = { ganz: "Beide Schiffe haben das Ziel erreicht.", halb: "Nur ein Schiff hat das Ziel erreicht – halbe Wertung.", nein: "Kein Schiff hat den Auftrag erfüllt." };
const GRUND: Record<string, string> = { aufgabe: "Aufgegeben.", abbruch: "Vom Admin abgebrochen – ohne Wertung.", regeln: "Wegen einer Regeländerung ohne Wertung beendet.", verloren: "Der Versorger ging verloren.", versenkt: "Ein Schiff wurde versenkt.", zeit: "Die Zeit lief ab." };

export function GemeinsamNachbesprechungSeite(p: { a: PartieAnsicht; onBack: () => void; onRevanche: () => void; onAnnehmen: (code: string) => void; busy: boolean }) {
  const g = p.a.ende?.gemeinsam as GemeinsamNachbesprechung;
  const me = p.a.rolle as GemeinsamRolle;
  const [sicht, setSicht] = useState<GemeinsamRolle>(me);
  const s = g.fahrten[sicht];
  const d = useMemo(() => buildDebrief(s, RULES), [s]);
  const pc = useGroesse() === "pc";
  useKopfHoehe();
  const w = g.wertung;
  const titel = !w.gewertet ? "Ohne Wertung" : w.sieg ? "Gemeinsamer Erfolg" : "Auftrag gescheitert";
  const rv = p.a.revanche;
  return (
    <div className={pc ? "mx-auto grid max-w-[1600px] gap-3 p-3" : "mx-auto grid max-w-3xl gap-3 p-3"} data-testid="partie-nachbesprechung">
      <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} kicker={`${MISSION_NAME[p.a.mission] ?? p.a.mission} mit ${p.a.gegner ?? "?"} · Nachbesprechung`} title={titel} testId="partie-ergebnis" />
      <p className="px-1 text-sm">
        {g.ende?.grund === "aufgabe" || g.ende?.grund === "abbruch" || g.ende?.grund === "regeln" ? GRUND[g.ende.grund] : (ERFUELLT[g.ende?.erfuellt ?? ""] ?? "")}
        {g.ende?.aufgegeben ? ` (${ROLLEN_NAME[g.ende.aufgegeben]})` : ""}
      </p>
      {w.gewertet && (
        <div className="grid gap-2" data-testid="wertung-gemeinsam">
          <div className="grid gap-2 sm:grid-cols-2">
            {(["geleitschutz", "partner"] as GemeinsamRolle[]).map((r) => (
              <div key={r} className="rounded-lg border border-rule bg-card px-2.5 py-2">
                <div className="flex items-baseline justify-between">
                  <span className="font-semibold">
                    {ROLLEN_NAME[r]}
                    {r === me ? " (du)" : ""} · {g.schiffe[r] ? RULES.classes[g.schiffe[r]?.cls ?? "korvette"].name : ""}
                  </span>
                  <span className="font-mono text-lg font-semibold">{w.fahrten[r].summe}</span>
                </div>
                <ul className="mt-1 grid gap-0.5 text-sm">
                  {w.fahrten[r].zeilen.map((z, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span className="text-ink2">{z.label}</span>
                      <span className="font-mono">{z.points > 0 ? `+${z.points}` : z.points}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="flex items-baseline justify-between rounded-lg border border-moos bg-moos-bg px-2.5 py-2 font-semibold" data-testid="wertung-summe">
            <span>Gemeinsame Wertung{w.faktor < 1 ? " (halb)" : ""}</span>
            <span className="font-mono text-lg">{w.summe}</span>
          </p>
        </div>
      )}
      <div className="grid gap-2">
        {rv ? (
          rv.vonMir ? (
            <p className="text-sm text-ink2" data-testid="revanche-gesendet">Neue Fahrt angeboten – {rv.status === "offen" ? "wartet auf Annahme." : rv.status}</p>
          ) : rv.status === "offen" && rv.code ? (
            <Button onClick={() => p.onAnnehmen(rv.code as string)} disabled={p.busy} testId="revanche-annehmen">
              Neue Fahrt annehmen (Rollen getauscht)
            </Button>
          ) : null
        ) : (
          <Button onClick={p.onRevanche} disabled={p.busy || !p.a.gegner} testId="revanche">
            Noch eine Fahrt – Rollen tauschen
          </Button>
        )}
      </div>
      <Segmented<GemeinsamRolle>
        label="Fahrt"
        value={sicht}
        onChange={setSicht}
        testId="sicht-umschalter"
        options={(["geleitschutz", "partner"] as GemeinsamRolle[]).map((r) => ({ value: r, label: `${ROLLEN_NAME[r]}${r === me ? " (du)" : ""}`, hint: "wahre Lage Zug für Zug" }))}
      />
      <EnemyReplay state={s} debrief={d} height={pc ? `calc(${RESTHOEHE} - 16rem)` : undefined} />
      <div className={pc ? "grid grid-cols-2 gap-3" : "grid gap-3"}>
        <Card title="Kettenverlauf (Küste gegen dieses Schiff)">
          <ChainChart series={d.chains} turns={turnsOf(s, RULES)} />
        </Card>
        <Card title="Zusammenspiel je Zug">
          <ol className="grid gap-0.5 text-sm" data-testid="gemeinsam-zuege">
            {g.zuege.map((z) => (
              <li key={z.zug}>
                <span className="font-mono text-xs text-ink2">Z{z.zug}</span> {z.link ? "Datenlink" : "ohne Datenlink"}
                {z.schirm ? " · Fla-Schirm" : ""}
                {z.auto.length ? ` · KI führte ${z.auto.map((r) => ROLLEN_NAME[r]).join(", ")}` : ""}
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
