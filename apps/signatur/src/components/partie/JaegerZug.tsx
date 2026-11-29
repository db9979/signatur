// Zug des Jägers (VORLAGE-MEHRSPIELER 3.2): Lagebild nur aus eigenem Wissen – eigene Mittel, Kontakte mit
// Unsicherheit, Kette je Seite, vermuteter Ort. Befehle mit 3 Befehlspunkten: Sensor senden/schweigen (0), Schnellboot
// oder U-Boot bewegen (1), Aufklärer-Kurs (1), Feuerbefehl ab Kette 4 auf den vermuteten Ort (1, mit Rückfrage),
// Scheinmeldung (2). U-Boot gegen U-Jäger (VORLAGE 4): Fregatte bewegen (1) und aktives Sonar (0, verrät sie dem
// U-Boot), Hubschrauber-Tauchpunkt (1), Bojenfeld des Aufklärers (1). PC dreispaltig (Lage · Karte · Befehle), Handy:
// Karte über die Resthöhe, Befehle und Lage im Blatt.
import { useMemo, useState } from "react";
import type { Hex, JaegerBefehle, JaegerEinheit, JaegerSicht, Richtung, ScheinVorlage, Threat } from "../../core.ts";
import { PARTIE, RICHTUNGEN, RULES, SCHEIN_VORLAGEN, allHexes, befehlsPunkte, canMove, dist, isWater, key, leereBefehle, splitUnit, unitSpeed } from "../../core.ts";
import { Button, Chip, Confirm, Segmented, Sheet, choiceLook } from "../ui.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../layout/Geruest.tsx";
import { Lagekarte } from "./Lagekarte.tsx";
import { JaegerLage, JaegerMeldungen } from "./JaegerLage.tsx";

const MOBIL = ["schnellboot", "uboot", "ujagdfregatte", "ujagdheli"];
type Modus = "bewegen" | "kurs" | "bojen";

function asThreat(e: JaegerEinheit): Threat {
  return { id: e.id, ...splitUnit(e.art), side: e.seite, pos: e.pos, alive: e.alive, ammo: e.ammo, active: e.active, dir: 1, row: e.pos.r } as Threat;
}

/** Felder, die eine Einheit in diesem Zug erreichen kann (der Kern prüft dasselbe noch einmal). */
export function zielFelder(js: JaegerSicht, e: JaegerEinheit, art: Modus): Hex[] {
  if (art === "kurs") return allHexes(js.map);
  if (art === "bojen") return allHexes(js.map).filter((h) => isWater(js.map, h) && dist(h, e.pos) <= PARTIE.ujagd.bojenWeite);
  const t = asThreat(e);
  const sp = unitSpeed(t, js.schauplatz === "offen", RULES);
  return allHexes(js.map).filter((h) => dist(h, e.pos) <= sp && dist(h, e.pos) > 0 && canMove(t, h, js.map, sp));
}

export function JaegerZug(p: {
  sicht: JaegerSicht;
  gegner: string | null;
  frist: string;
  abgegeben: boolean;
  start?: JaegerBefehle | null;
  onSend: (b: JaegerBefehle) => Promise<void>;
  onBack: () => void;
  onAufgeben: () => void;
}) {
  const js = p.sicht;
  const ujagd = js.art === "ujagd";
  const [b, setB] = useState<JaegerBefehle>(() => p.start ?? { ...leereBefehle(), schweigen: js.einheiten.filter((e) => e.schweigt && e.alive).map((e) => e.id), ...(ujagd ? { aktiv: js.einheiten.filter((e) => e.aktiv && e.alive).map((e) => e.id), bojen: {} } : {}) });
  const [sel, setSel] = useState<string | null>(null);
  const [modus, setModus] = useState<Modus | null>(null);
  const [feuerAsk, setFeuerAsk] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"befehle" | "lage" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [aendern, setAendern] = useState(false);
  const size = useGroesse();
  useKopfHoehe();
  const bp = befehlsPunkte(b);
  const left = PARTIE.bp - bp;
  const unit = js.einheiten.find((e) => e.id === sel) ?? null;
  const ziele = useMemo(() => (unit && modus ? zielFelder(js, unit, modus) : []), [js, unit, modus]);
  const warten = p.abgegeben && !aendern;
  const set = (patch: Partial<JaegerBefehle>) => {
    setErr(null);
    setB({ ...b, ...patch });
  };
  const without = (rec: Record<string, Hex>, id: string) => Object.fromEntries(Object.entries(rec).filter(([k]) => k !== id));
  const onHex = (h: Hex) => {
    if (!unit || !modus) return;
    if (modus === "bewegen") set({ bewegen: { ...b.bewegen, [unit.id]: h } });
    else if (modus === "bojen") set({ bojen: { ...(b.bojen ?? {}), [unit.id]: h }, kurs: without(b.kurs, unit.id) });
    else set({ kurs: { ...b.kurs, [unit.id]: h } });
    setModus(null);
  };
  const toggleSchweigen = (id: string) => set({ schweigen: b.schweigen.includes(id) ? b.schweigen.filter((x) => x !== id) : [...b.schweigen, id] });
  const aktiv = b.aktiv ?? [];
  const toggleAktiv = (id: string) => set({ aktiv: aktiv.includes(id) ? aktiv.filter((x) => x !== id) : [...aktiv, id] });
  const send = async () => {
    if (bp > PARTIE.bp) return setErr(`Höchstens ${PARTIE.bp} Befehlspunkte.`);
    setBusy(true);
    try {
      await p.onSend(b);
      setAendern(false);
      setSheet(null);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const vermutet = js.seiten.filter((s) => s.vermutet).map((s) => ({ seite: s.id, pos: s.vermutet?.pos as Hex, label: `${s.name}?` }));
  const plan = [
    ...Object.entries(b.bewegen).map(([id, h]) => ({ von: js.einheiten.find((e) => e.id === id)?.pos as Hex, nach: h, art: "bewegen" as const })),
    ...Object.entries(b.kurs).map(([id, h]) => ({ von: js.einheiten.find((e) => e.id === id)?.pos as Hex, nach: h, art: "kurs" as const })),
    ...Object.entries(b.bojen ?? {}).map(([id, h]) => ({ von: js.einheiten.find((e) => e.id === id)?.pos as Hex, nach: h, art: "kurs" as const })),
  ].filter((x) => x.von);
  const karte = (
    <Lagekarte
      map={js.map}
      env={js.env}
      start={js.start}
      einheiten={js.einheiten.filter((e) => e.alive || e.art === "minenfeld").map((e) => ({ ...e, schweigt: b.schweigen.includes(e.id) }))}
      kontakte={js.kontakte.filter((k) => js.zug - 1 - k.zug <= 2).map((k) => ({ ...k, alt: js.zug - 1 - k.zug }))}
      vermutet={vermutet}
      auswahl={sel}
      felder={new Set(warten ? [] : ziele.map(key))}
      plan={plan}
      onHex={onHex}
      onEinheit={(id) => {
        setSel(id === sel ? null : id);
        setModus(null);
        if (size === "handy" && id !== sel) setSheet("befehle");
      }}
      label="Lagekarte der Küste: eigene Mittel, Kontakte, vermuteter Ort"
      testId="jaeger-karte"
    />
  );

  const einheitZeile = (e: JaegerEinheit) => {
    const mobile = MOBIL.includes(e.art);
    const heli = e.art === "ujagdheli";
    const air = e.art === "aufklaerer";
    const sensor = e.art !== "minenfeld" && e.art !== "batterie";
    const moved = b.bewegen[e.id];
    const course = b.kurs[e.id];
    const boje = b.bojen?.[e.id];
    const heliWartet = heli && !e.active && js.zug < (e.abZug ?? 2);
    const on = sel === e.id;
    return (
      <div key={e.id} className={`grid gap-1 rounded-lg border px-2 py-1.5 ${on ? choiceLook(true) : "border-rule2 bg-card"}`} data-testid={`einheit-${e.id}`}>
        <button type="button" className="flex min-h-9 items-center justify-between gap-2 text-left text-sm font-semibold" onClick={() => setSel(on ? null : e.id)} aria-pressed={on}>
          <span>
            {e.name} <span className="font-mono text-xs text-ink2">{e.pos.c},{e.pos.r}</span>
          </span>
          <span className="text-xs font-normal text-ink2">
            {e.art === "minenfeld" ? `${e.felder?.length ?? 1} ${(e.felder?.length ?? 1) === 1 ? "Feld" : "Felder"}` : e.ammo ? `${e.ammo} Salven` : ""}
            {(air || heli) && !e.active ? ` ab Zug ${e.abZug}` : ""}
            {e.bisZug ? ` hört bis Zug ${e.bisZug}` : ""}
            {e.aktiv ? " · sendete aktiv" : ""}
          </span>
        </button>
        {on && !warten && (
          <div className="flex flex-wrap gap-1.5">
            {sensor && <Chip on={!b.schweigen.includes(e.id)} label={b.schweigen.includes(e.id) ? "Schweigt" : "Sendet"} hint="0 BP" onClick={() => toggleSchweigen(e.id)} testId="sensor-schalter" />}
            {mobile &&
              (moved ? (
                <Button kind="ghost" onClick={() => set({ bewegen: without(b.bewegen, e.id) })} testId="bewegen-aufheben">
                  Fahrt nach {moved.c},{moved.r} aufheben
                </Button>
              ) : (
                <Button kind="ghost" disabled={left < PARTIE.kosten.bewegen || heliWartet} onClick={() => setModus(modus === "bewegen" ? null : "bewegen")} testId="bewegen">
                  {modus === "bewegen" ? "Ziel auf der Karte wählen …" : heli ? (heliWartet ? `Tauchpunkt ab Zug ${e.abZug}` : "Tauchpunkt wählen (1 BP)") : "Bewegen (1 BP)"}
                </Button>
              ))}
            {e.art === "ujagdfregatte" && <Chip on={aktiv.includes(e.id)} label={aktiv.includes(e.id) ? "Aktives Sonar an" : "Aktives Sonar aus"} hint="0 BP · findet sicher, verrät die Fregatte" onClick={() => toggleAktiv(e.id)} testId="aktivsonar" />}
            {air && ujagd && e.active &&
              (boje ? (
                <Button kind="ghost" onClick={() => set({ bojen: without(b.bojen ?? {}, e.id) })} testId="bojen-aufheben">
                  Bojenfeld {boje.c},{boje.r} aufheben
                </Button>
              ) : (
                <Button kind="ghost" disabled={left < PARTIE.kosten.bojen || !(e.bojen ?? 0)} onClick={() => setModus(modus === "bojen" ? null : "bojen")} testId="bojen">
                  {modus === "bojen" ? "Feld für die Bojen wählen …" : `Bojenfeld legen (1 BP · noch ${e.bojen ?? 0})`}
                </Button>
              ))}
            {air && !boje &&
              (course ? (
                <Button kind="ghost" onClick={() => set({ kurs: without(b.kurs, e.id) })} testId="kurs-aufheben">
                  Kurs {course.c},{course.r} aufheben
                </Button>
              ) : (
                <Button kind="ghost" disabled={left < PARTIE.kosten.kurs} onClick={() => setModus(modus === "kurs" ? null : "kurs")} testId="kurs">
                  {modus === "kurs" ? "Kursziel wählen …" : `Kurs festlegen (1 BP)${e.kurs ? ` · bisher ${e.kurs.c},${e.kurs.r}` : ""}`}
                </Button>
              ))}
          </div>
        )}
      </div>
    );
  };
  const feuer = js.seiten.filter((s) => s.einheiten.some((id) => js.einheiten.find((e) => e.id === id && e.ammo > 0 && e.alive)));
  const befehle = (
    <div className="grid gap-3" data-testid="jaeger-befehle">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Befehlspunkte</span>
        <span className="font-mono text-lg font-semibold" data-testid="bp">
          {bp} / {PARTIE.bp}
        </span>
      </div>
      <div className="grid gap-1.5">{js.einheiten.filter((e) => e.alive).map(einheitZeile)}</div>
      {feuer.length > 0 && (
        <div className="grid gap-1.5" aria-label="Feuerbefehl">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Feuerbefehl (1 BP, ab Kette {PARTIE.feuerAbKette})</span>
          {feuer.map((s) =>
            b.feuer.includes(s.id) ? (
              <Button key={s.id} kind="danger" onClick={() => set({ feuer: b.feuer.filter((x) => x !== s.id) })} testId={`feuer-aufheben-${s.id}`}>
                Feuerbefehl {s.name} zurücknehmen
              </Button>
            ) : (
              <Button key={s.id} kind="ghost" disabled={warten || !s.feuerErlaubt || left < PARTIE.kosten.feuer} onClick={() => setFeuerAsk(s.id)} testId={`feuer-${s.id}`}>
                {s.feuerErlaubt ? `Feuer frei: ${s.name}` : `${s.name}: Kette ${s.kette} – noch kein Feuer`}
              </Button>
            ),
          )}
        </div>
      )}
      <div className="grid gap-1.5">
        <Chip on={!!b.schein} label="Scheinmeldung (2 BP)" hint="kommt beim Gegner als abgefangene Meldung an" disabled={warten || (!b.schein && left < PARTIE.kosten.schein)} onClick={() => set({ schein: b.schein ? null : { vorlage: "gemeldet" } })} testId="schein" />
        {b.schein && (
          <>
            <Segmented<ScheinVorlage> label="Inhalt" value={b.schein.vorlage} onChange={(v) => set({ schein: { vorlage: v, ...(SCHEIN_VORLAGEN[v].richtung ? { richtung: b.schein?.richtung ?? "Norden" } : {}) } })} options={(Object.keys(SCHEIN_VORLAGEN) as ScheinVorlage[]).map((v) => ({ value: v, label: SCHEIN_VORLAGEN[v].name }))} testId="schein-vorlage" />
            {SCHEIN_VORLAGEN[b.schein.vorlage].richtung && <Segmented<Richtung> label="Richtung" value={b.schein.richtung ?? "Norden"} onChange={(r) => set({ schein: { vorlage: "suche", richtung: r } })} options={RICHTUNGEN.map((r) => ({ value: r, label: r }))} compact />}
          </>
        )}
      </div>
    </div>
  );
  const abgeben = (
    <div className="grid gap-1">
      {err && <p className="text-xs text-siegel" data-testid="jaeger-fehler">{err}</p>}
      {warten ? (
        <div className="grid gap-1.5" data-testid="warte-auf-gegner">
          <p className="rounded-lg border border-rule bg-inset px-2 py-1.5 text-sm">Befehle für Zug {js.zug} abgegeben – warte auf den Gegner. Ausgewertet wird, sobald beide abgegeben haben.</p>
          <Button kind="ghost" onClick={() => setAendern(true)} testId="befehle-aendern">
            Befehle ändern
          </Button>
        </div>
      ) : (
        <Button onClick={send} disabled={busy} testId="befehle-abgeben">
          Befehle abgeben · Zug {js.zug}
        </Button>
      )}
    </div>
  );
  const kopfzeile = (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-1 text-sm">
      <span className="font-serif text-lg font-semibold">
        Zug {js.zug} / {js.zuege}
      </span>
      <span className="text-ink2">{p.gegner ? `gegen ${p.gegner}` : ""} · {p.frist}</span>
    </div>
  );
  const dialog = (
    <Confirm
      open={!!feuerAsk}
      title="Feuerbefehl geben?"
      text={(() => {
        const s = js.seiten.find((x) => x.id === feuerAsk);
        const v = s?.meldung?.pos ?? s?.vermutet?.pos;
        return `${s?.name ?? ""}: Salve auf den vermuteten Ort${v ? ` ${v.c},${v.r}` : ""}. Liegt dort nur eine Fehlmeldung, ist die Salve verloren – und kostet Wertung.`;
      })()}
      yes="Feuer frei"
      no="Abbrechen"
      danger
      onYes={() => {
        if (feuerAsk) set({ feuer: [...b.feuer, feuerAsk] });
        setFeuerAsk(null);
      }}
      onNo={() => setFeuerAsk(null)}
    />
  );
  const lage = <JaegerLage sicht={js} />;
  const meldungen = <JaegerMeldungen sicht={js} />;
  const aufgeben = (
    <Button kind="ghost" onClick={p.onAufgeben} testId="aufgeben">
      Aufgeben
    </Button>
  );
  if (size === "pc")
    return (
      <div className="mx-auto grid max-w-[1700px] grid-cols-[300px_minmax(0,1fr)_340px] gap-3 p-3" style={{ height: RESTHOEHE }} data-testid="jaeger-zug">
        <aside className="flex min-h-0 flex-col gap-2 overflow-y-auto" aria-label="Lage" tabIndex={-1}>
          <button type="button" onClick={p.onBack} className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-lg px-1 text-sm font-semibold text-see" data-testid="zurueck">
            <span aria-hidden="true">◀</span> Partien
          </button>
          <h1 className="font-serif text-2xl font-semibold" tabIndex={-1}>
            {ujagd ? "Die U-Jagd führen" : "Die Küste führen"}
          </h1>
          {lage}
          {meldungen}
          {aufgeben}
        </aside>
        <div className="flex min-h-0 flex-col gap-1">
          {kopfzeile}
          <div className="min-h-0 flex-1">{karte}</div>
        </div>
        <aside className="flex min-h-0 flex-col gap-2" aria-label="Befehle">
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">{befehle}</div>
          {abgeben}
        </aside>
        {dialog}
      </div>
    );
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-1.5 px-2 pt-1" style={{ height: RESTHOEHE }} data-testid="jaeger-zug">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={p.onBack} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-see" data-testid="zurueck">
          <span aria-hidden="true">◀</span> Partien
        </button>
        <h1 className="sr-only">Die Küste führen</h1>
        {kopfzeile}
      </div>
      <div className="flex flex-wrap gap-1 text-xs" data-testid="ketten-kurz">
        {js.seiten.map((s) => (
          <span key={s.id} className={`rounded-full border px-2 py-0.5 ${s.kette >= 4 ? "border-siegel text-siegel" : "border-rule2"}`}>
            {s.name}: {s.ketteName}
          </span>
        ))}
      </div>
      <div className="min-h-0 flex-1">{karte}</div>
      {modus && <p className="text-sm text-see" aria-live="polite">{modus === "bewegen" ? "Ziel antippen (umrandet)." : modus === "bojen" ? "Feld für das Bojenfeld antippen (umrandet)." : "Kursziel des Seefernaufklärers antippen."}</p>}
      <div className="grid grid-cols-[auto_auto_1fr] items-center gap-1.5 pb-2">
        <Button kind="ghost" onClick={() => setSheet("befehle")} testId="blatt-befehle">
          Befehle {bp}/{PARTIE.bp}
        </Button>
        <Button kind="ghost" onClick={() => setSheet("lage")} testId="blatt-lage">
          Lage
        </Button>
        {abgeben}
      </div>
      <Sheet open={sheet !== null} title={sheet === "lage" ? "Lage der Küste" : "Befehle"} onClose={() => setSheet(null)} testId="jaeger-blatt">
        {sheet === "lage" ? (
          <div className="grid gap-3">
            {lage}
            {meldungen}
            {aufgeben}
          </div>
        ) : (
          <div className="grid gap-3">
            {befehle}
            {modus && (
              <Button onClick={() => setSheet(null)} testId="zur-karte">
                Zur Karte – Ziel wählen
              </Button>
            )}
          </div>
        )}
      </Sheet>
      {dialog}
    </div>
  );
}
