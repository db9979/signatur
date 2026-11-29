// Nachbesprechung aus Gegnersicht: Karte Zug für Zug (Schieberegler und Schritte), dazu was der Gegner in diesem Zug
// wusste – Würfe mit Wahrscheinlichkeit, Meldungen samt Fehlmeldungen, Kettenstand und vermuteter Ort je Seite.
import { useState } from "react";
import type { Debrief, GameState, TurnView } from "../core.ts";
import { CHAIN_NAMES, SIG_NAMES, WEATHER_NAMES, dist, fmtBearing, bearing, threatName } from "../core.ts";
import { HexMap } from "./HexMap.tsx";
import { Button, Card, pct } from "./ui.tsx";
import { useUnitCard } from "./Einheitenkarte.tsx";

function TurnDetail({ s, v }: { s: GameState; v: TurnView }) {
  const name = (id: string) => {
    const t = s.threats.find((x) => x.id === id);
    return t ? threatName(t) : id;
  };
  return (
    <div className="grid gap-2 text-sm" data-testid="zug-detail">
      <p className="text-ink2">
        {v.env.night ? "Nacht" : "Tag"}, {WEATHER_NAMES[v.env.weather]} · Schiff {v.from.c},{v.from.r} → {v.to.c},{v.to.r} ·{" "}
        {s.log[v.turn - 1]?.orders.speed === "aeusserste" ? "Äußerste" : s.log[v.turn - 1]?.orders.speed === "marsch" ? "Marsch" : "Schleich"},
        Abstrahlung {s.log[v.turn - 1]?.orders.emission}
      </p>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Würfe der Sensoren</div>
        {v.contacts.length === 0 && v.mines.length === 0 ? (
          <p className="text-ink2">Kein Sensor hatte dich in Reichweite.</p>
        ) : (
          <ul className="grid gap-0.5" data-testid="zug-wuerfe">
            {v.contacts.map((c, i) => (
              <li key={i} className={c.hit ? "text-siegel" : "text-ink2"}>
                <span className="font-semibold">{threatName(c)}</span>
                {c.channel ? ` ${c.channel}` : ""}
                {c.target === "versorger" ? " → Versorger" : c.target === "frachter" ? " → Frachter" : ""} ({SIG_NAMES[c.sig]} {c.value}, {c.dist} Hex): {pct(c.prob)} · Wurf {c.roll}/{c.need}
                {c.hit ? " – Kontakt" : " – nichts"}
                <span className="block text-xs text-ink2">{c.causes.join(", ")}</span>
              </li>
            ))}
            {v.mines.map((m, i) => (
              <li key={`m${i}`} className={m.hit ? "text-siegel" : "text-ink2"}>
                <span className="font-semibold">Minenfeld</span> ({m.sig === "magnetik" ? "Magnetik" : "Akustik"} {m.value}): {pct(m.prob)} · Wurf {m.roll}/{m.need}
                {m.hit ? " – Treffer" : " – blieb ruhig"}
              </li>
            ))}
          </ul>
        )}
      </div>
      {v.reports.length > 0 && (
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Meldungen</div>
          <ul className="grid gap-0.5">
            {v.reports.map((r, i) => (
              <li key={i} className={r.falseReport ? "text-warn" : ""}>
                {name(r.threatId)} meldet ein Schiff bei {r.pos.c},{r.pos.r}
                {r.falseReport ? ` – Fehlmeldung, ${dist(r.pos, v.to)} Hex daneben` : " – richtig"}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Kette nach dem Zug</div>
        <ul className="grid gap-0.5" data-testid="zug-kette">
          {v.sides.map((x) => {
            const where = x.view?.report?.pos ?? x.view?.track;
            return (
              <li key={x.sideId}>
                <span className="font-semibold">{x.label}</span>: {x.chain} {CHAIN_NAMES[x.chain]}
                {where && x.chain > 0
                  ? ` · vermutet dich bei ${where.c},${where.r}${dist(where, v.to) > 0 ? ` (${dist(where, v.to)} Hex daneben)` : " (genau)"}`
                  : ""}
              </li>
            );
          })}
        </ul>
      </div>
      <p>
        <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Verraten hat dich: </span>
        {v.betrayed.length ? v.betrayed.map((k) => SIG_NAMES[k]).join(", ") : "nichts"}
      </p>
      {v.attacks.map((a, i) => (
        <div key={i} className="rounded border-l-4 border-siegel bg-siegel-bg px-2 py-0.5 text-xs">
          {a.lines.join(" ")}
          {a.kind === "flugkoerper" || a.kind === "torpedo"
            ? ` (aus ${fmtBearing(bearing(v.to, v.threatPos[a.by] ?? v.to))})`
            : ""}
        </div>
      ))}
    </div>
  );
}

export function EnemyReplay({ state: s, debrief: d, height }: { state: GameState; debrief: Debrief; height?: string }) {
  const n = d.timeline.length;
  const [step, setStep] = useState(0); // 0 = Gesamtbild, 1…n = Zug
  const v = step > 0 ? d.timeline[step - 1] : undefined;
  const [unitCard, openUnit] = useUnitCard();
  const wide = !!height; // PC: Karte links über die volle Höhe, Regler und Würfe rechts daneben
  const map = (
    <HexMap
      state={s}
      truth
      replay={v}
      onUnit={openUnit}
      fill={wide}
      zoom={wide ? { enabled: true, focus: null, focusKey: "", tapZoom: false } : undefined}
      label={v ? `Gegnersicht nach Zug ${v.turn}` : "Gesamtbild: wahre Orte der Bedrohungen, dein Weg und alle Kontakte"}
    />
  );
  const controls = (
    <>
      <Card>
        <div className="flex items-center gap-2">
          <Button kind="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} testId="zug-zurueck" className="px-3">
            ◀
          </Button>
          <input
            type="range"
            min={0}
            max={n}
            value={step}
            onChange={(e) => setStep(Number(e.target.value))}
            aria-label="Zug wählen"
            className="min-w-0 flex-1 accent-[var(--sg-accent)]"
            data-testid="zug-regler"
          />
          <Button kind="ghost" onClick={() => setStep(Math.min(n, step + 1))} disabled={step === n} testId="zug-vor" className="px-3">
            ▶
          </Button>
        </div>
        <p className="mt-1 text-center font-serif text-lg font-semibold" data-testid="zug-titel">
          {v ? `Zug ${v.turn} von ${n} aus Gegnersicht` : "Gesamtbild"}
        </p>
        <p className="text-xs text-ink2">
          Spielmarken mit dickem roten Ring: wahre Orte der Bedrohungen (Zeichen wie in der Legende der Fahrt, antippen öffnet die Bildkarte).
          {v
            ? " Rote Linie: Sensor hatte Kontakt, graue gestrichelte: gewürfelt, nichts gefunden. Rotes Kreuz: wo der Gegner dich vermutet. Oranges „?“: Fehlmeldung."
            : " Zahlen: dein Standort je Zug, rot = gefunden. Gestrichelte Felder: Minen."}
        </p>
      </Card>
      {unitCard}
      {v && (
        <Card title={`Was der Gegner in Zug ${v.turn} wusste`}>
          <TurnDetail s={s} v={v} />
        </Card>
      )}
    </>
  );
  if (wide)
    return (
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(260px,320px)] gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(300px,400px)]" style={{ height }} data-testid="gegnersicht">
        <div className="min-h-0">{map}</div>
        <div className="grid min-h-0 content-start gap-2 overflow-y-auto overscroll-contain pr-1">{controls}</div>
      </div>
    );
  return (
    <div className="grid gap-2" data-testid="gegnersicht">
      <div className="overflow-hidden rounded-xl border border-rule">{map}</div>
      {controls}
    </div>
  );
}
