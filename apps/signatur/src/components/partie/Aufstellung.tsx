// Aufstellung des Jägers (VORLAGE-MEHRSPIELER 3.1): Katalog mit Punkten, Platzregel des gewählten Mittels sichtbar
// (erlaubte Felder umrandet, Text darunter), Mittel per Tipp auf die Karte setzen, auf ein gesetztes tippen = wählen
// und entfernen. Minenfeld: bis 3 zusammenhängende Flachwasserfelder, Horchkette: 4 Felder in Linie. Fehler prüft der
// Kern sofort (wie der Server). Abschicken mit Rückfrage. PC: Karte links groß, Katalog rechts; Handy: Karte oben,
// Katalog als Leiste darunter, ohne Seiten-Scrollen.
import { useMemo, useState } from "react";
import type { Aufstellung as AufstellungT, Difficulty, Env, GameMap, Hex, JagdMittel, PartieArt } from "../../core.ts";
import { PARTIE, katalogDer, RULES, aufstellungsPunkte, checkAufstellung, dist, key, katalog, mittelText, neighbors, platzFelder, same } from "../../core.ts";
import { Button, Confirm, choiceLook } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { RESTHOEHE, useGroesse, useKopfHoehe } from "../layout/Geruest.tsx";
import { Lagekarte, type KartenEinheit } from "./Lagekarte.tsx";

function MittelKnopf(p: { art: JagdMittel; on: boolean; count: number; left: number; onClick: () => void; compact: boolean }) {
  const k = katalog(p.art);
  const full = p.count >= PARTIE.hoechstGleiche || k.punkte > p.left;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={p.on}
      onClick={p.onClick}
      disabled={full && !p.on}
      className={`min-h-11 rounded-lg border px-2 py-1 text-left leading-tight disabled:opacity-40 ${choiceLook(p.on)} ${p.compact ? "shrink-0 text-xs" : "text-sm"}`}
      data-testid={`mittel-${p.art}`}
    >
      <span className="flex items-center justify-between gap-2 font-semibold">
        <span className="truncate">{k.name}</span>
        <span className="font-mono text-xs text-ink2">{k.punkte} P</span>
      </span>
      {!p.compact && (
        <span className="block text-[12px] text-ink2">
          {k.platzText}
          {p.count ? ` · gesetzt ${p.count}/${PARTIE.hoechstGleiche}` : ""}
        </span>
      )}
    </button>
  );
}

export function AufstellungSeite(p: { art?: PartieArt; map: GameMap; env: Env; stufe: Difficulty; gegner: string | null; onBack: () => void; onSend: (a: AufstellungT) => Promise<void> }) {
  const partieArt = p.art ?? "jagd";
  const KATALOG = katalogDer(partieArt);
  const [list, setList] = useState<AufstellungT>([]);
  const [art, setArt] = useState<JagdMittel>(partieArt === "ujagd" ? "ujagdfregatte" : "kuestenradar");
  const [mark, setMark] = useState<Hex[]>([]); // Felder für Minenfeld/Horchkette in Arbeit
  const [sel, setSel] = useState<number | null>(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const size = useGroesse();
  useKopfHoehe();
  const budget = PARTIE.punkte[p.stufe];
  const used = aufstellungsPunkte(list);
  const left = budget - used;
  const k = katalog(art);
  const multi = !!k.felder;
  const taken = new Set(list.filter((e) => e.art !== "aufklaerer").flatMap((e) => (e.felder ?? [e.pos]).map(key)));
  const allowed = useMemo(() => {
    const base = platzFelder(p.map, art).filter((h) => art === "aufklaerer" || !taken.has(key(h)));
    if (!multi || !mark.length) return base;
    // nächstes Feld: Nachbar eines markierten (Minenfeld) bzw. Fortsetzung der Linie (Horchkette)
    if (art === "minenfeld") return base.filter((h) => !mark.some((m) => same(m, h)) && mark.some((m) => dist(m, h) === 1));
    if (mark.length === 1) return base.filter((h) => dist(h, mark[0] as Hex) === 1);
    const a = mark[mark.length - 2] as Hex;
    const b = mark[mark.length - 1] as Hex;
    const dir = neighbors(a).findIndex((n) => same(n, b));
    const next = neighbors(b)[dir];
    return base.filter((h) => next && same(h, next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.map, art, mark, list]);
  const felder = new Set(sel === null && left >= k.punkte ? allowed.map(key) : []);
  const fehler = checkAufstellung(p.map, p.stufe, list, partieArt);
  const count = (a: JagdMittel) => list.filter((e) => e.art === a).length;
  const canAdd = count(art) < PARTIE.hoechstGleiche && left >= k.punkte;

  const place = (h: Hex) => {
    setErr(null);
    if (!canAdd) return;
    if (!multi) {
      setList([...list, { art, pos: h }]);
      return;
    }
    const m = [...mark, h];
    const need = k.felder?.max ?? 1;
    if (m.length >= need) finishMulti(m);
    else setMark(m);
  };
  const finishMulti = (m: Hex[]) => {
    if (!m.length) return;
    const pos = art === "horchkette" ? (m[1] as Hex) : (m[0] as Hex);
    setList([...list, { art, pos, felder: m }]);
    setMark([]);
  };
  const choose = (a: JagdMittel) => {
    setArt(a);
    setMark([]);
    setSel(null);
  };
  const onEinheit = (id: string) => {
    const i = Number(id.split("-").pop()) - 1;
    setSel(sel === i ? null : i);
  };
  const remove = () => {
    if (sel === null) return;
    setList(list.filter((_, i) => i !== sel));
    setSel(null);
  };
  const send = async () => {
    setAsk(false);
    setBusy(true);
    try {
      await p.onSend(list);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const einheiten: KartenEinheit[] = list.map((e, i) => ({ id: `${e.art}-${i + 1}`, art: e.art, pos: e.pos, ...(e.felder ? { felder: e.felder } : {}) }));
  const selected = sel !== null ? list[sel] : null;
  const pc = size !== "handy";

  const regel = (
    <div className="rounded-lg border border-rule bg-inset px-2.5 py-1.5 text-sm" data-testid="platzregel" aria-live="polite">
      {selected ? (
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <b>{katalog(selected.art).name}</b> bei {selected.pos.c},{selected.pos.r}
          </span>
          <Button kind="danger" onClick={remove} testId="mittel-entfernen">
            Entfernen
          </Button>
        </span>
      ) : (
        <>
          <b>{k.name}</b>: {k.platzText}, mindestens {PARTIE.abstandStart} Hex vom Start.{" "}
          {multi && mark.length > 0 && `${mark.length} von ${k.felder?.max} Feldern. `}
          {!canAdd && (count(art) >= PARTIE.hoechstGleiche ? `Höchstens ${PARTIE.hoechstGleiche} gleiche.` : "Nicht genug Punkte.")}
          {pc && <span className="block text-xs text-ink2">{mittelText(art, RULES)}</span>}
        </>
      )}
      {art === "minenfeld" && mark.length > 0 && mark.length < 3 && (
        <Button kind="ghost" className="mt-1" onClick={() => finishMulti(mark)} testId="minenfeld-fertig">
          Minenfeld mit {mark.length} {mark.length === 1 ? "Feld" : "Feldern"} setzen
        </Button>
      )}
    </div>
  );
  const punkte = (
    <div className="flex items-baseline justify-between gap-2" data-testid="aufstellung-punkte">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink2">Aufstellungspunkte</span>
      <span className="font-mono text-lg font-semibold">
        {used} / {budget}
      </span>
    </div>
  );
  const katalogListe = (compact: boolean) => (
    <div role="radiogroup" aria-label="Mittel" className={compact ? "flex gap-1.5 overflow-x-auto pb-1" : "grid gap-1.5"} data-testid="katalog">
      {KATALOG.map((x) => (
        <MittelKnopf key={x.art} art={x.art} on={x.art === art} count={count(x.art)} left={left} onClick={() => choose(x.art)} compact={compact} />
      ))}
    </div>
  );
  const fertig = (
    <div className="grid gap-1">
      {fehler.length > 0 && list.length > 0 && (
        <p className="text-xs text-siegel" data-testid="aufstellung-fehler">
          {fehler[0]?.text}
        </p>
      )}
      {err && <p className="text-xs text-siegel">{err}</p>}
      <Button onClick={() => setAsk(true)} disabled={busy || fehler.length > 0} testId="aufstellung-senden">
        Aufstellung abschicken
      </Button>
    </div>
  );
  const karte = (
    <Lagekarte
      map={p.map}
      env={p.env}
      start={p.map.start}
      einheiten={einheiten}
      auswahl={sel !== null ? `${list[sel]?.art}-${sel + 1}` : null}
      felder={felder}
      markiert={mark}
      onHex={(h) => (felder.has(key(h)) ? place(h) : setSel(null))}
      onEinheit={onEinheit}
      label="Lagekarte: erlaubte Felder umrandet, antippen setzt das gewählte Mittel"
      testId="aufstellung-karte"
    />
  );
  const kopf = <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} kicker={`Aufstellung · ${p.gegner ? `gegen ${p.gegner}` : "Jäger"}`} title={partieArt === "ujagd" ? "Die U-Jagd aufstellen" : "Die Küste aufstellen"} />;
  const dialog = (
    <Confirm
      open={ask}
      title="Aufstellung abschicken?"
      text={`${list.length} Mittel für ${used} von ${budget} Punkten. Danach lässt sie sich nicht mehr ändern; der Gegner erhält einen Lagebrief mit Fehlern je Stufe.${left > 0 ? ` ${left} gesparte Punkte zählen für deine Wertung.` : ""}`}
      yes="Abschicken"
      no="Weiter aufstellen"
      onYes={send}
      onNo={() => setAsk(false)}
    />
  );
  if (pc)
    return (
      <div className="mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)_360px] gap-4 p-3" style={{ height: RESTHOEHE }} data-testid="aufstellung">
        <div className="flex min-h-0 flex-col gap-2">
          {kopf}
          <div className="min-h-0 flex-1">{karte}</div>
        </div>
        <aside className="flex min-h-0 flex-col gap-2" aria-label="Katalog">
          {punkte}
          {regel}
          <div className="min-h-0 flex-1 overflow-y-auto pr-1">{katalogListe(false)}</div>
          {fertig}
        </aside>
        {dialog}
      </div>
    );
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-1.5 px-2 pt-1" style={{ height: RESTHOEHE }} data-testid="aufstellung">
      {kopf}
      <div className="min-h-0 flex-1">{karte}</div>
      {regel}
      {punkte}
      {katalogListe(true)}
      <div className="pb-2">{fertig}</div>
      {dialog}
    </div>
  );
}
