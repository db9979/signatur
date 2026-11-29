// Partien (Briefwechsel: Jäger gegen Gejagten, U-Boot gegen U-Jäger, Gemeinsam gegen die KI): Liste, Partie anlegen,
// Einladung annehmen und je nach Art, Phase und Rolle Aufstellung (Jäger), Lagebrief und Schiffswahl (Gejagter bzw.
// beide Partner), Zug (Jäger-Ansicht, bekannte Fahrtansicht, Gemeinsam mit Partner und Funk) und Nachbesprechung. Der Server rechnet und liefert nur die eigene Sicht; während man wartet, fragt die Seite alle
// 10 Sekunden (und beim Zurückkehren ins Fenster) nach, ob der Gegner gezogen hat.
import { useCallback, useEffect, useRef, useState } from "react";
import type { GemeinsamBefehl, JaegerBefehle, Orders } from "../core.ts";
import type { PartieAnsicht, PartieEintrag } from "../konto/partien.ts";
import { ART_NAME, fristRest, mitGegen, partien, rollenName } from "../konto/partien.ts";
import { Note } from "../components/konto/Feld.tsx";
import { Button, Card, Confirm } from "../components/ui.tsx";
import { SeitenKopf } from "../components/seiten/Kopf.tsx";
import { PartienListe } from "../components/partie/PartienListe.tsx";
import { NeuePartieSeite } from "../components/partie/NeuePartie.tsx";
import { EinladungSeite } from "../components/partie/Einladung.tsx";
import { AufstellungSeite } from "../components/partie/Aufstellung.tsx";
import { SchiffWahl } from "../components/partie/SchiffWahl.tsx";
import { JaegerZug } from "../components/partie/JaegerZug.tsx";
import { GejagterZug } from "../components/partie/GejagterZug.tsx";
import { PartieNachbesprechung } from "../components/partie/Nachbesprechung.tsx";
import { GemeinsamNachbesprechungSeite } from "../components/partie/NachbesprechungGemeinsam.tsx";
import { GemeinsamZug } from "../components/partie/Gemeinsam.tsx";
import { shareOrCopy } from "../components/start/Bereiche.tsx";
import { useErsterKontakt } from "../components/KurzEinfuehrung.tsx";
import { partieAusloeser } from "../einfuehrungen.ts";

export type PartienZiel = { art: "liste" } | { art: "neu" } | { art: "einladung"; code: string } | { art: "partie"; id: number };

function Warten(p: { a: PartieAnsicht; text: string; onBack: () => void }) {
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3" data-testid="partie-warten">
      <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} kicker={`Partie ${mitGegen(p.a.art)} ${p.a.gegner ?? "?"} · ${rollenName(p.a.art, p.a.rolle)}`} title={p.a.art === "gemeinsam" ? "Warte auf den Partner" : "Warte auf den Gegner"} />
      <Card>
        <p>{p.text}</p>
        <p className="mt-1 text-sm text-ink2">{p.a.fristEnde ? `Frist: ${fristRest(p.a.fristEnde)}.` : ""} Du bekommst „Du bist dran“, sobald du wieder handeln musst.</p>
      </Card>
    </div>
  );
}

function OffeneEinladung(p: { a: PartieAnsicht; onBack: () => void; onWithdraw: () => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const e = p.a.einladung;
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3" data-testid="partie-offen">
      <SeitenKopf back={{ label: "Partien", onClick: p.onBack }} kicker={`Einladung · ${ART_NAME[p.a.art]} · du bist ${rollenName(p.a.art, p.a.rolle)}`} title="Wartet auf Annahme" />
      <Card>
        <p className="text-center font-mono text-3xl font-bold tracking-[0.3em]">{e?.code}</p>
        <p className="mt-1 break-all text-center text-sm text-ink2">{e?.link}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Button kind="ghost" onClick={async () => setCopied(await shareOrCopy(`Signatur – ${ART_NAME[p.a.art]}: ${e?.link} (Code ${e?.code})`))}>
            {copied ? "Kopiert" : "Link teilen"}
          </Button>
          <Button kind="danger" onClick={p.onWithdraw} testId="einladung-zurueckziehen">
            Zurückziehen
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function PartienScreen(p: { loggedIn: boolean; teaching: boolean; initial: PartienZiel; onBack: () => void; onLogin: () => void }) {
  const [ziel, setZiel] = useState<PartienZiel>(p.initial);
  const [list, setList] = useState<{ partien: PartieEintrag[]; laufend: number } | null>(null);
  const [a, setA] = useState<PartieAnsicht | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [giveUp, setGiveUp] = useState(false);
  const id = ziel.art === "partie" ? ziel.id : null;
  const aRef = useRef(a);
  aRef.current = a;

  const loadList = useCallback(() => {
    setErr(null);
    partien.liste().then(setList, (e: Error) => setErr(e.message));
  }, []);
  const load = useCallback(async () => {
    if (id === null) return;
    try {
      const v = await partien.ansicht(id);
      // nur ersetzen, wenn sich etwas geändert hat (sonst verliert die Fahrt ihre Planung)
      const cur = aRef.current;
      if (!cur || cur.id !== v.id || cur.zug !== v.zug || cur.phase !== v.phase || cur.status !== v.status || cur.abgegeben !== v.abgegeben || cur.amZug !== v.amZug || JSON.stringify(cur.revanche) !== JSON.stringify(v.revanche)) setA(v);
      setErr(null);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    setZiel(p.initial);
  }, [p.initial]);
  useEffect(() => {
    if (ziel.art === "liste" && p.loggedIn) loadList();
    if (ziel.art === "partie") {
      setA(null);
      void load();
    }
  }, [ziel, p.loggedIn, loadList, load]);
  // Warten: regelmäßig nachfragen
  const waiting = !!a && a.status !== "beendet" && (!a.amZug || a.abgegeben);
  useEffect(() => {
    if (id === null || !waiting) return;
    const t = window.setInterval(() => void load(), 10000);
    const vis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [id, waiting, load]);

  // Erster Kontakt mit einer Partie-Art bzw. Rolle: kurze Einführung
  const kurz = ziel.art === "partie" && a && a.status === "laufend" ? partieAusloeser(a.art, a.rolle) : null;
  useErsterKontakt(kurz ? [kurz] : []);

  const toList = () => setZiel({ art: "liste" });
  const open = (pid: number) => setZiel({ art: "partie", id: pid });
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!p.loggedIn && ziel.art !== "einladung")
    return (
      <div className="mx-auto grid max-w-xl gap-3 p-3" data-testid="partien">
        <SeitenKopf back={{ label: "Start", onClick: p.onBack }} title="Partien" />
        <Card>
          <p className="text-sm">Partien (Jäger gegen Gejagten, U-Boot gegen U-Jäger, Gemeinsam gegen die KI) laufen über den Server und brauchen ein Konto. Solo bleibt ohne Konto spielbar.</p>
          <Button className="mt-2 w-full" onClick={p.onLogin} testId="partien-anmelden">
            Anmelden oder registrieren
          </Button>
        </Card>
      </div>
    );
  if (ziel.art === "liste")
    return (
      <PartienListe
        list={list?.partien ?? null}
        laufend={list?.laufend ?? 0}
        error={err}
        onBack={p.onBack}
        onNeu={() => setZiel({ art: "neu" })}
        onOpen={(e) => (e.eingeladen && e.code ? setZiel({ art: "einladung", code: e.code }) : open(e.id))}
        onCode={(code) => setZiel({ art: "einladung", code })}
        onReload={loadList}
      />
    );
  if (ziel.art === "neu") return <NeuePartieSeite onBack={toList} onDone={toList} />;
  if (ziel.art === "einladung") return <EinladungSeite code={ziel.code} loggedIn={p.loggedIn} onBack={toList} onLogin={p.onLogin} onAccepted={open} />;
  if (!a)
    return (
      <div className="mx-auto grid max-w-xl gap-3 p-3">
        <SeitenKopf back={{ label: "Partien", onClick: toList }} title="Partie" />
        {err ? <Note kind="fehler">{err}</Note> : <p className="text-sm text-ink2">Lädt …</p>}
      </div>
    );
  const frist = a.fristEnde ? fristRest(a.fristEnde) : "";
  const confirmGiveUp = (
    <Confirm
      open={giveUp}
      title="Partie aufgeben?"
      text={a.art === "gemeinsam" ? "Die gemeinsame Fahrt endet für beide ohne Erfolg; du bekommst keine Punkte." : "Dein Gegner gewinnt; die Partie wird mit deiner Aufgabe gewertet."}
      yes="Aufgeben"
      no="Weiterspielen"
      danger
      onYes={() => {
        setGiveUp(false);
        void act(() => partien.aufgeben(a.id));
      }}
      onNo={() => setGiveUp(false)}
    />
  );
  if (a.status === "beendet" && a.ende && a.art === "gemeinsam")
    return (
      <GemeinsamNachbesprechungSeite
        a={a}
        busy={busy}
        onBack={toList}
        onRevanche={() => void act(() => partien.revanche(a.id))}
        onAnnehmen={(code) =>
          void act(async () => {
            const r = await partien.annehmen(code);
            open(r.id);
          })
        }
      />
    );
  if (a.status === "beendet" && a.ende)
    return (
      <PartieNachbesprechung
        a={a}
        busy={busy}
        onBack={toList}
        onRevanche={() => void act(() => partien.revanche(a.id))}
        onAnnehmen={(code) =>
          void act(async () => {
            const r = await partien.annehmen(code);
            open(r.id);
          })
        }
      />
    );
  if (a.status === "offen") return <OffeneEinladung a={a} onBack={toList} onWithdraw={() => void partien.zurueckziehen(a.id).then(toList)} />;
  if (a.status !== "laufend") return <Warten a={a} text={`Diese Partie ist ${a.status}.`} onBack={toList} />;
  if (a.phase === "aufstellung")
    return a.rolle === "jaeger" && a.aufstellung ? (
      <AufstellungSeite art={a.aufstellung.art} map={a.aufstellung.map} env={a.aufstellung.env} stufe={a.stufe} gegner={a.gegner} onBack={toList} onSend={(list) => act(() => partien.aufstellung(a.id, list))} />
    ) : (
      <Warten a={a} text="Der Jäger stellt seine Mittel auf. Danach bekommst du den Lagebrief und wählst Schiff und Ausrüstung." onBack={toList} />
    );
  if (a.phase === "ausruestung" && a.art === "gemeinsam")
    return a.amZug && a.lage ? (
      <SchiffWahl lage={a.lage} schiffe={a.schiffe} kicker={`Gemeinsam · ${rollenName(a.art, a.rolle)}`} hinweis="Die Küste führt die KI; ihre Aufstellung kennt ihr nicht, der Lagebrief kann Fehler enthalten." onBack={toList} onSend={(cls, eq) => act(() => partien.schiff(a.id, cls, eq))} />
    ) : (
      <Warten a={a} text="Dein Schiff steht. Dein Partner liest den Lagebrief und wählt Schiff und Ausrüstung." onBack={toList} />
    );
  if (a.phase === "ausruestung")
    return a.rolle === "gejagter" && a.lage ? (
      <SchiffWahl lage={a.lage} schiffe={a.schiffe} kicker={`Partie · ${rollenName(a.art, a.rolle)}`} onBack={toList} onSend={(cls, eq) => act(() => partien.schiff(a.id, cls, eq))} />
    ) : (
      <Warten a={a} text="Der Gegner liest den Lagebrief und wählt Schiff und Ausrüstung. Deine Aufstellung steht." onBack={toList} />
    );
  if (a.art === "gemeinsam" && a.gemeinsam)
    return (
      <>
        <GemeinsamZug
          key={`${a.id}-${a.zug}`}
          id={a.id}
          sicht={a.gemeinsam}
          nachrichten={a.nachrichten ?? []}
          teaching={p.teaching}
          abgegeben={a.abgegeben}
          eigene={a.eigeneBefehle as GemeinsamBefehl | null}
          partnerName={a.gegner}
          frist={frist}
          onSend={async (b) => {
            await partien.befehle(a.id, a.zug, b);
            await load();
          }}
          onBack={toList}
          onAufgeben={() => setGiveUp(true)}
        />
        {confirmGiveUp}
      </>
    );
  if (a.rolle === "jaeger" && a.jaeger)
    return (
      <>
        <JaegerZug
          key={`${a.id}-${a.zug}`}
          sicht={a.jaeger}
          gegner={a.gegner}
          frist={frist}
          abgegeben={a.abgegeben}
          start={a.eigeneBefehle as JaegerBefehle | null}
          onSend={async (b) => {
            await partien.befehle(a.id, a.zug, b);
            await load();
          }}
          onBack={toList}
          onAufgeben={() => setGiveUp(true)}
        />
        {confirmGiveUp}
      </>
    );
  if (a.lage)
    return (
      <>
        <GejagterZug
          key={`${a.id}-${a.zug}`}
          lage={a.lage}
          teaching={p.teaching}
          abgegeben={a.abgegeben}
          eigene={a.eigeneBefehle as Orders | null}
          gegner={a.gegner}
          frist={frist}
          onSend={async (o) => {
            await partien.befehle(a.id, a.zug, o);
            await load();
          }}
          onBack={toList}
          onAufgeben={() => setGiveUp(true)}
        />
        {confirmGiveUp}
      </>
    );
  return <Warten a={a} text="Lädt …" onBack={toList} />;
}
