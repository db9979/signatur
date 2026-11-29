// Bereiche des Starts: Tagesfahrt (eine feste Fahrt pro Tag, Ergebnis teilen) und Feldzug (fortsetzen oder neu).
import { useState } from "react";
import type { CampaignState, DailyConfig, GameState } from "../../core.ts";
import { RULES, campaignScore, missionName } from "../../core.ts";
import type { DailyRecord } from "../../ablage.ts";
import { Button, Card, Dot, choiceLook } from "../ui.tsx";

/** Text teilen: Teilen-Dialog des Geräts, sonst Zwischenablage. */
export async function shareOrCopy(text: string): Promise<"geteilt" | "kopiert" | "fehler"> {
  try {
    if (typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ text });
      return "geteilt";
    }
    await navigator.clipboard.writeText(text);
    return "kopiert";
  } catch {
    return "fehler";
  }
}

function fmtDate(d: string): string {
  const [y, m, dd] = d.split("-");
  return `${dd}.${m}.${y}`;
}

export function DailyCard(props: { config: DailyConfig; record: DailyRecord | null; running: GameState | null; onStart: () => void; onResume: () => void }) {
  const c = props.config;
  const [done, setDone] = useState<string | null>(null);
  return (
    <Card title="Tagesfahrt">
      <p className="text-sm" data-testid="tagesfahrt-info">
        <span className="font-mono text-xs text-ink2">{fmtDate(c.date)}</span> · {RULES.classes[c.shipClass].name} · {RULES.theaters[c.theater].name} · {missionName(c.mission, RULES)} · {c.difficulty}
      </p>
      <p className="text-xs text-ink2">Eine Fahrt pro Tag, für alle gleich. Neue Fahrt um Mitternacht (deutsche Zeit).</p>
      {props.record ? (
        <div className="mt-2 grid gap-2" data-testid="tagesfahrt-gefahren">
          <p className={`font-semibold ${props.record.success ? "text-moos" : "text-siegel"}`}>Heute schon gefahren: {props.record.score} Punkte</p>
          <p className="break-words rounded-lg bg-inset px-2 py-1 font-mono text-xs">{props.record.share}</p>
          <Button kind="ghost" onClick={async () => setDone(await shareOrCopy(props.record?.share ?? ""))} testId="tagesfahrt-teilen">
            {done === "kopiert" ? "Kopiert" : done === "geteilt" ? "Geteilt" : "Ergebnis teilen"}
          </Button>
        </div>
      ) : props.running ? (
        <Button onClick={props.onResume} className="mt-2 w-full" testId="tagesfahrt-fortsetzen">
          Tagesfahrt fortsetzen
        </Button>
      ) : (
        <Button onClick={props.onStart} className="mt-2 w-full" testId="tagesfahrt-start">
          Tagesfahrt starten
        </Button>
      )}
    </Card>
  );
}

export function CampaignCard(props: { campaign: CampaignState | null; onNew: (cls: "korvette" | "fregatte" | "uboot") => void; onResume: () => void; onDrop: () => void }) {
  const c = props.campaign;
  const [cls, setCls] = useState<"korvette" | "fregatte" | "uboot">("korvette");
  const [confirm, setConfirm] = useState(false);
  const ships = ["korvette", "fregatte", "uboot"] as const;
  return (
    <Card title="Feldzug">
      {c ? (
        <div className="grid gap-2" data-testid="feldzug-stand">
          <p className="text-sm">
            {RULES.classes[c.shipClass].name} · Fahrt {Math.min(c.index + 1, c.legs.length)} von {c.legs.length} · Rumpf {c.ship.hull}/{c.ship.hullMax} · {c.yardPoints} Werftpunkte
          </p>
          <ol className="flex gap-1" aria-label="Fortschritt">
            {c.legs.map((l, i) => {
              const r = c.results[i];
              return <li key={l.seed} title={missionName(l.mission, RULES)} className={`h-2 flex-1 rounded-sm ${r ? (r.success ? "bg-moos" : "bg-siegel") : i === c.index ? "bg-accent" : "bg-track"}`} />;
            })}
          </ol>
          {c.status !== "werft" && <p className="text-sm font-semibold">Beendet – Endwertung {campaignScore(c, RULES).total} Punkte</p>}
          <div className="grid grid-cols-2 gap-2">
            <Button kind="ghost" onClick={() => (confirm ? (props.onDrop(), setConfirm(false)) : setConfirm(true))} testId="feldzug-verwerfen">
              {confirm ? "Wirklich neu?" : "Neuer Feldzug"}
            </Button>
            <Button onClick={props.onResume} testId="feldzug-fortsetzen">
              {c.status === "werft" ? "Fortsetzen" : "Endwertung"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-2">
          <p className="text-sm text-ink2">{RULES.campaign.minLegs}–{RULES.campaign.maxLegs} Fahrten hintereinander. Schaden und Vorräte bleiben; zwischen den Fahrten repariert, lädt und rüstet die Werft.</p>
          <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Schiff für den Feldzug">
            {ships.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={cls === k}
                onClick={() => setCls(k)}
                className={`flex min-h-11 items-center justify-center gap-1 rounded-lg border px-1 text-sm font-semibold ${choiceLook(cls === k)}`}
                data-testid={`feldzug-schiff-${k}`}
              >
                <Dot on={cls === k} />
                {RULES.classes[k].name}
              </button>
            ))}
          </div>
          <Button onClick={() => props.onNew(cls)} testId="feldzug-neu">
            Feldzug beginnen
          </Button>
        </div>
      )}
    </Card>
  );
}
