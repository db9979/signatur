// Anmelden, Registrieren (mit Einladungscode), Passwort vergessen, Link aus der Mail (bestätigen, neues Passwort).
import { useEffect, useRef, useState } from "react";
import { post, type KontoState } from "../../konto/api.ts";
import { Button, Card, Segmented } from "../ui.tsx";
import { Field, Note, Status, useBusy } from "./Feld.tsx";

export type AuthMode = "anmelden" | "registrieren" | "vergessen";

export function AuthForms(props: { initial?: AuthMode; mailReady: boolean; onLoggedIn: (k: KontoState) => void }) {
  const [mode, setMode] = useState<AuthMode>(props.initial ?? "anmelden");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const b = useBusy();

  const login = async () => {
    setUnconfirmed(false);
    try {
      const r = await post<KontoState>("/api/konto/anmelden", { email, password });
      props.onLoggedIn(r);
    } catch (e) {
      const err = e as Error & { data?: { unconfirmed?: boolean } };
      setUnconfirmed(!!err.data?.unconfirmed);
      await b.run(() => Promise.reject(err));
    }
  };
  const register = () => b.run(() => post<{ message: string }>("/api/konto/registrieren", { email, password, name, code }), (r) => r.message);
  const forgot = () => b.run(() => post<{ message: string }>("/api/konto/passwort-vergessen", { email }), (r) => r.message);
  const resend = () => b.run(() => post<{ message: string }>("/api/konto/bestaetigung-erneut", { email }), (r) => r.message);

  return (
    <Card>
      <Segmented<AuthMode>
        label="Konto"
        value={mode}
        testId="konto-modus"
        onChange={(m) => {
          setMode(m);
          b.clear();
        }}
        options={[
          { value: "anmelden", label: "Anmelden" },
          { value: "registrieren", label: "Registrieren" },
          { value: "vergessen", label: "Passwort vergessen" },
        ]}
      />
      <form
        className="mt-3 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void (mode === "anmelden" ? login() : mode === "registrieren" ? register() : forgot());
        }}
      >
        <Field label="E-Mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} maxLength={254} testId="feld-email" />
        {mode === "registrieren" && (
          <Field label="Kapitänsname" value={name} onChange={setName} maxLength={20} autoComplete="nickname" hint="3–20 Zeichen, für alle sichtbar in der Bestenliste" testId="feld-name" />
        )}
        {mode !== "vergessen" && (
          <Field
            label="Passwort"
            type="password"
            autoComplete={mode === "anmelden" ? "current-password" : "new-password"}
            value={password}
            onChange={setPassword}
            hint={mode === "registrieren" ? "mindestens 10 Zeichen" : undefined}
            testId="feld-passwort"
          />
        )}
        {mode === "registrieren" && <Field label="Einladungscode" value={code} onChange={(v) => setCode(v.toUpperCase())} maxLength={12} autoComplete="off" hint="6 Zeichen, vom Admin" testId="feld-code" />}
        <Button disabled={b.busy} testId="konto-absenden" onClick={() => void (mode === "anmelden" ? login() : mode === "registrieren" ? register() : forgot())}>
          {mode === "anmelden" ? "Anmelden" : mode === "registrieren" ? "Registrieren" : "Link zum Zurücksetzen schicken"}
        </Button>
        <Status s={b} testId="konto-meldung" />
        {unconfirmed && (
          <Button kind="ghost" onClick={() => void resend()} testId="bestaetigung-erneut">
            Bestätigungsmail erneut schicken
          </Button>
        )}
        {!props.mailReady && mode !== "anmelden" && <p className="text-xs text-ink2">Hinweis: Der Mailversand ist noch nicht eingerichtet.</p>}
        <p className="text-xs text-ink2">Ein Konto brauchst du nur für Bestenliste und später Mehrspieler. Solo bleibt ohne Konto und offline spielbar.</p>
      </form>
    </Card>
  );
}

/** Link aus der Mail: Anschrift bestätigen oder neues Passwort setzen. */
export function MailLink(props: { kind: "bestaetigen" | "passwort-neu"; token: string; onDone: () => void }) {
  const b = useBusy();
  const [pw, setPw] = useState("");
  const [done, setDone] = useState(false);
  const once = useRef(false);
  useEffect(() => {
    if (props.kind !== "bestaetigen" || once.current) return;
    once.current = true;
    void b.run(() => post<{ message: string }>("/api/konto/bestaetigen", { token: props.token }), (r) => (setDone(true), r.message));
  }, [props.kind, props.token]); // eslint-disable-line react-hooks/exhaustive-deps
  if (props.kind === "bestaetigen")
    return (
      <Card title="Anschrift bestätigen">
        {b.busy && <p className="text-sm">Funkspruch wird geprüft …</p>}
        <Status s={b} testId="link-meldung" />
        {(done || b.err) && (
          <Button className="mt-2 w-full" onClick={props.onDone} testId="link-weiter">
            Zur Anmeldung
          </Button>
        )}
      </Card>
    );
  return (
    <Card title="Neues Passwort">
      {done ? (
        <div className="grid gap-2">
          <Note kind="ok" testId="link-meldung-ok">
            {b.ok}
          </Note>
          <Button onClick={props.onDone} testId="link-weiter">
            Zur Anmeldung
          </Button>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <Field label="Neues Passwort" type="password" autoComplete="new-password" value={pw} onChange={setPw} hint="mindestens 10 Zeichen" testId="feld-passwort-neu" />
          <Button
            disabled={b.busy}
            testId="passwort-setzen"
            onClick={() => void b.run(() => post<{ message: string }>("/api/konto/passwort-neu", { token: props.token, password: pw }), (r) => (setDone(true), r.message))}
          >
            Passwort setzen
          </Button>
          <Status s={b} />
        </form>
      )}
    </Card>
  );
}
