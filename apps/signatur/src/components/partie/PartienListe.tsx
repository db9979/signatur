// „Meine Partien“: am Zug · wartet · Einladungen · beendet, je mit Art, Gegner bzw. Partner, Rolle, Zug und Frist.
// Dazu Neue Partie, Code eingeben und die Bestenlisten je Art. Rückweg „◀ Start“.
import { useEffect, useState } from "react";
import type { PartieArt, Rolle } from "../../core.ts";
import { RULES } from "../../core.ts";
import type { BestenEintrag, PartieEintrag } from "../../konto/partien.ts";
import { ART_NAME, STUFEN_NAME, fristRest, mitGegen, partien, rollenName } from "../../konto/partien.ts";
import { Field, Note } from "../konto/Feld.tsx";
import { Button, Card, Segmented } from "../ui.tsx";
import { SeitenKopf } from "../seiten/Kopf.tsx";
import { useGroesse } from "../layout/Geruest.tsx";

const PHASE: Record<string, string> = { einladung: "Einladung offen", aufstellung: "Aufstellung", ausruestung: "Schiffswahl", laufend: "läuft", beendet: "beendet" };

function Zeile({ p, onOpen }: { p: PartieEintrag; onOpen: () => void }) {
  const ort = RULES.theaters[p.schauplatz]?.place ?? p.schauplatz;
  const info =
    p.status === "beendet"
      ? p.ergebnis === "sieg"
        ? `Sieg · ${p.punkte ?? 0} Punkte`
        : p.ergebnis === "niederlage"
          ? `Niederlage · ${p.punkte ?? 0} Punkte`
          : "ohne Wertung"
      : p.eingeladen
        ? `lädt dich ein · ${fristRest(p.fristEnde)}`
        : p.status === "offen"
          ? `Code ${p.code ?? "–"} · wartet auf Annahme`
          : `${p.phase === "laufend" ? `Zug ${p.zug}` : PHASE[p.phase] ?? p.phase} · ${fristRest(p.fristEnde)}`;
  return (
    <button type="button" onClick={onOpen} className={`grid min-h-11 w-full gap-0.5 rounded-lg border px-3 py-2 text-left ${p.amZug && p.status !== "beendet" ? "border-accent bg-inset" : "border-rule2 bg-card"}`} data-testid={`partie-${p.id}`}>
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{p.gegner ? `${mitGegen(p.art)} ${p.gegner}` : p.art === "gemeinsam" ? "Partner offen" : "Gegner offen"}</span>
        <span className="text-xs text-ink2">
          {ART_NAME[p.art ?? "jagd"]} · {p.revancheVon ? "Revanche · " : ""}als {rollenName(p.art, p.rolle)}
        </span>
      </span>
      <span className="flex items-baseline justify-between gap-2 text-sm text-ink2">
        <span>
          {ort} · {STUFEN_NAME[p.stufe]} · Frist {p.frist} h
        </span>
        <span className={p.amZug && p.status !== "beendet" ? "font-semibold text-ink" : ""}>{info}</span>
      </span>
    </button>
  );
}

function Gruppe({ titel, list, onOpen, testId }: { titel: string; list: PartieEintrag[]; onOpen: (p: PartieEintrag) => void; testId: string }) {
  if (!list.length) return null;
  return (
    <section className="grid gap-1.5" aria-label={titel} data-testid={testId}>
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink2">
        {titel} ({list.length})
      </h2>
      {list.map((p) => (
        <Zeile key={`${p.id}-${p.eingeladen}`} p={p} onOpen={() => onOpen(p)} />
      ))}
    </section>
  );
}

export function Bestenlisten() {
  const [art, setArt] = useState<PartieArt>("jagd");
  const [rolle, setRolle] = useState<Rolle>("jaeger");
  const [list, setList] = useState<BestenEintrag[] | null>(null);
  useEffect(() => {
    setList(null);
    partien.bestenliste(art, art === "gemeinsam" ? null : rolle).then((r) => setList(r.eintraege), () => setList([]));
  }, [art, rolle]);
  return (
    <Card title="Bestenlisten" testId="partien-bestenliste">
      <Segmented<PartieArt> label="Art" value={art} onChange={setArt} compact testId="bestenliste-art" options={(["jagd", "ujagd", "gemeinsam"] as const).map((a) => ({ value: a, label: ART_NAME[a] }))} />
      {art !== "gemeinsam" && (
        <div className="mt-2">
          <Segmented<Rolle> label="Rolle" value={rolle} onChange={setRolle} options={[{ value: "jaeger", label: rollenName(art, "jaeger") }, { value: "gejagter", label: rollenName(art, "gejagter") }]} />
        </div>
      )}
      {list === null ? (
        <p className="mt-2 text-sm text-ink2">Lädt …</p>
      ) : list.length === 0 ? (
        <p className="mt-2 text-sm text-ink2">Noch keine gewerteten Partien.</p>
      ) : (
        <ol className="mt-2 grid gap-0.5 text-sm">
          {list.map((e, i) => (
            <li key={e.name} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-2 border-b border-rule py-0.5">
              <span className="font-mono text-ink2">{i + 1}.</span>
              <span className="font-semibold">{e.name}</span>
              <span className="font-mono">
                {e.punkte} P · {e.siege}/{e.partien} Siege
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

export function PartienListe(p: { list: PartieEintrag[] | null; laufend: number; error: string | null; onBack: () => void; onNeu: () => void; onOpen: (e: PartieEintrag) => void; onCode: (code: string) => void; onReload: () => void }) {
  const [code, setCode] = useState("");
  const pc = useGroesse() === "pc";
  const list = p.list ?? [];
  const amZug = list.filter((x) => x.amZug && x.status === "laufend");
  const einladungen = list.filter((x) => x.eingeladen);
  const wartet = list.filter((x) => !x.eingeladen && (x.status === "offen" || (x.status === "laufend" && !x.amZug)));
  const beendet = list.filter((x) => !["offen", "laufend"].includes(x.status));
  const links = (
    <div className="grid content-start gap-3">
      <Card>
        <p className="text-sm">
          <b>Briefwechsel:</b> Jäger gegen Gejagten, U-Boot gegen U-Jäger oder gemeinsam gegen die KI. Alle geben ihre Befehle ab, wann sie Zeit haben; ausgewertet wird, sobald alle abgegeben haben.
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
          <Button onClick={p.onNeu} testId="partie-neu" disabled={p.laufend >= 10}>
            Neue Partie
          </Button>
          <Button kind="ghost" onClick={p.onReload} testId="partien-neu-laden">
            Aktualisieren
          </Button>
        </div>
        {p.laufend >= 10 && <p className="mt-1 text-xs text-ink2">Höchstens 10 laufende Partien.</p>}
      </Card>
      <Card title="Einladung mit Code">
        <form
          className="grid grid-cols-[1fr_auto] items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim().length === 6) p.onCode(code.trim().toUpperCase());
          }}
        >
          <Field label="Code (6 Zeichen)" value={code} onChange={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} maxLength={6} testId="einladung-code" />
          <Button onClick={() => code.length === 6 && p.onCode(code)} disabled={code.length !== 6} testId="einladung-oeffnen">
            Öffnen
          </Button>
        </form>
      </Card>
      {pc && <Bestenlisten />}
    </div>
  );
  const rechts = (
    <div className="grid content-start gap-4">
      {p.error && <Note kind="fehler">{p.error}</Note>}
      {p.list === null && !p.error && <p className="text-sm text-ink2">Lädt …</p>}
      {p.list !== null && !list.length && <p className="rounded-xl border border-dashed border-rule2 p-3 text-sm text-ink2">Noch keine Partien. Lade einen Kapitän per Name oder Link ein.</p>}
      <Gruppe titel="Am Zug" list={amZug} onOpen={p.onOpen} testId="gruppe-am-zug" />
      <Gruppe titel="Einladungen an dich" list={einladungen} onOpen={p.onOpen} testId="gruppe-einladungen" />
      <Gruppe titel="Wartet" list={wartet} onOpen={p.onOpen} testId="gruppe-wartet" />
      <Gruppe titel="Beendet" list={beendet} onOpen={p.onOpen} testId="gruppe-beendet" />
      {!pc && <Bestenlisten />}
    </div>
  );
  return (
    <div className="mx-auto grid max-w-6xl gap-3 p-3" data-testid="partien">
      <SeitenKopf back={{ label: "Start", onClick: p.onBack }} title="Partien" kicker="Briefwechsel" />
      {pc ? (
        <div className="grid grid-cols-[360px_minmax(0,1fr)] items-start gap-4">
          {links}
          {rechts}
        </div>
      ) : (
        <>
          {links}
          {rechts}
        </>
      )}
    </div>
  );
}
