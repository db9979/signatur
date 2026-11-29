// Konto: nicht angemeldet Anmelden/Registrieren/Passwort vergessen; angemeldet Einstellungen, Freunde, lokale
// Ergebnisse übernehmen, Passwort ändern, Abmelden, Konto löschen; für Admins der Weg in den Admin-Bereich. Am PC
// mehrspaltig: Anmelden mit Erklärung daneben; angemeldet Kapitän und Zugang, Benachrichtigungen, Freunde.
import { useState } from "react";
import { post, type KontoState } from "../konto/api.ts";
import type { Konto } from "../konto/useKonto.ts";
import { loadResults } from "../ablage.ts";
import { AuthForms, MailLink, type AuthMode } from "../components/konto/Anmeldung.tsx";
import { NotifySettings } from "../components/konto/Benachrichtigungen.tsx";
import { Friends } from "../components/konto/Freunde.tsx";
import { Field, Status, useBusy } from "../components/konto/Feld.tsx";
import { Button, Card } from "../components/ui.tsx";
import { useGroesse } from "../components/layout/Geruest.tsx";
import { AbgleichKarte } from "../components/konto/Abgleich.tsx";

export type MailLinkInfo = { kind: "bestaetigen" | "passwort-neu"; token: string } | null;

export function KontoScreen(props: { konto: Konto; link: MailLinkInfo; initial?: AuthMode; onLinkDone: () => void; onBack: () => void; onBoard: () => void; onAdmin: () => void }) {
  const k = props.konto;
  const u = k.user;
  const pc = useGroesse() === "pc"; // am PC steht „Zugang“ unter dem Kapitän, sonst am Ende
  if (props.link)
    return (
      <div className="mx-auto grid max-w-lg gap-3 p-3" data-testid="konto">
        <MailLink kind={props.link.kind} token={props.link.token} onDone={props.onLinkDone} />
      </div>
    );
  if (!u)
    return (
      <div className="mx-auto grid max-w-lg gap-3 p-3 lg:max-w-5xl lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start lg:gap-4" data-testid="konto">
        <h1 className="px-1 pt-1 font-serif text-2xl font-semibold lg:col-span-2">Konto</h1>
        {k.offline ? (
          <Card>
            <p className="text-sm">Der Server ist gerade nicht erreichbar. Solo-Fahrten gehen weiter offline.</p>
          </Card>
        ) : (
          <AuthForms initial={props.initial} mailReady={k.mail !== false} onLoggedIn={(s: KontoState) => k.set(s)} />
        )}
        <div className="grid content-start gap-3">
          <Card title="Wozu ein Konto?">
            <ul className="grid list-disc gap-1 pl-5 text-sm">
              <li>Fahrten für die Bestenliste einreichen – der Server spielt sie aus Startwert und Befehlen nach und wertet selbst.</li>
              <li>Tagesfahrt, Wochenliste und ewige Bestwerte, auf Wunsch nur unter Freunden.</li>
              <li>Benachrichtigungen per E-Mail oder Push, zum Beispiel der Wochenrückblick.</li>
            </ul>
            <p className="mt-2 text-xs text-ink2">Registrieren geht nur mit Einladungscode vom Admin.</p>
          </Card>
          <Button kind="ghost" onClick={props.onBack}>
            Zurück
          </Button>
        </div>
      </div>
    );
  const access = <AccountActions email={u.email} onGone={() => void k.refresh()} />;
  return (
    <div className="mx-auto grid max-w-xl gap-3 p-3 md:max-w-5xl md:grid-cols-2 md:items-start lg:max-w-[1400px] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-4" data-testid="konto">
      <div className="grid min-w-0 content-start gap-3">
        <Card>
          <div className="font-mono text-xs uppercase tracking-widest text-siegel">Kapitän</div>
          <h1 className="font-serif text-2xl font-semibold" data-testid="kapitaen-name">
            {u.name}
          </h1>
          <p className="text-sm text-ink2">{u.email}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button onClick={props.onBoard} testId="konto-bestenliste">
              Bestenliste
            </Button>
            {u.role === "admin" ? (
              <Button kind="ghost" onClick={props.onAdmin} testId="admin-oeffnen">
                Admin-Bereich
              </Button>
            ) : (
              <Button kind="ghost" onClick={props.onBack}>
                Zum Start
              </Button>
            )}
          </div>
        </Card>
        {!u.statsImported && <ImportCard onDone={() => void k.refresh()} />}
        {pc && access}
      </div>
      <div className="grid min-w-0 content-start gap-3">{k.prefs && <NotifySettings prefs={k.prefs} onPrefs={(prefs) => k.set({ ...k, prefs })} />}</div>
      <div className="grid min-w-0 content-start gap-3">
        <AbgleichKarte user={u.id} />
        <Friends />
        {!pc && access}
      </div>
    </div>
  );
}

function ImportCard(props: { onDone: () => void }) {
  const results = loadResults();
  const b = useBusy();
  if (!results.length) return null;
  return (
    <Card title="Lokale Ergebnisse übernehmen">
      <p className="text-sm">In diesem Browser liegen {results.length} Fahrten mit Auszeichnungen und Bestwerten. Übernommen werden sie als Statistik ins Konto – in die Bestenliste kommen nur eingereichte, vom Server nachgespielte Fahrten.</p>
      <Button className="mt-2 w-full" disabled={b.busy} onClick={() => void b.run(() => post("/api/konto/uebernehmen", { results }), () => "Übernommen.").then((r) => r && props.onDone())} testId="uebernehmen">
        Übernehmen
      </Button>
      <Status s={b} />
    </Card>
  );
}

function AccountActions(props: { email: string; onGone: () => void }) {
  const [old, setOld] = useState("");
  const [pw, setPw] = useState("");
  const [delPw, setDelPw] = useState("");
  const [confirm, setConfirm] = useState(false);
  const b = useBusy();
  return (
    <Card title="Zugang">
      <div className="grid gap-2">
        <Button kind="ghost" onClick={() => void post("/api/konto/abmelden").finally(props.onGone)} testId="abmelden">
          Abmelden
        </Button>
        <details className="rounded-lg border border-rule p-2">
          <summary className="cursor-pointer text-sm font-semibold">Passwort ändern</summary>
          <div className="mt-2 grid gap-2">
            <Field label="Bisheriges Passwort" type="password" autoComplete="current-password" value={old} onChange={setOld} />
            <Field label="Neues Passwort" type="password" autoComplete="new-password" value={pw} onChange={setPw} hint="mindestens 10 Zeichen" />
            <Button onClick={() => void b.run(() => post<{ message: string }>("/api/konto/passwort-aendern", { old, password: pw }), (r) => r.message)}>Ändern</Button>
          </div>
        </details>
        <details className="rounded-lg border border-rule p-2">
          <summary className="cursor-pointer text-sm font-semibold text-siegel">Konto löschen</summary>
          <div className="mt-2 grid gap-2">
            <p className="text-sm">Löscht das Konto, alle eingereichten Fahrten, Freundschaften und den abgeglichenen Spielstand. Lokale Solo-Stände bleiben in diesem Browser.</p>
            <Field label="Passwort zur Bestätigung" type="password" autoComplete="current-password" value={delPw} onChange={setDelPw} />
            {confirm ? (
              <Button kind="danger" onClick={() => void b.run(() => post("/api/konto/loeschen", { password: delPw })).then((r) => r && props.onGone())} testId="loeschen-endgueltig">
                Endgültig löschen
              </Button>
            ) : (
              <Button kind="danger" onClick={() => setConfirm(true)}>
                Konto löschen …
              </Button>
            )}
          </div>
        </details>
        <Status s={b} />
      </div>
    </Card>
  );
}
