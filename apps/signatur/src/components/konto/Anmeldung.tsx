// Anmelden, Registrieren (mit Einladungscode), Passwort vergessen, Link aus der Mail (bestätigen, neues Passwort).
import { useEffect, useRef, useState } from "react";
import { post, type KontoState } from "../../konto/api.ts";
import { Button, Card, Segmented } from "../ui.tsx";
import { Field, Note, Status, useBusy } from "./Feld.tsx";

export type AuthMode = "anmelden" | "registrieren" | "vergessen";

type FeldKey = "email" | "name" | "password" | "code";
type Fehler = Partial<Record<FeldKey, string>>;
const ORDER: FeldKey[] = ["email", "name", "password", "code"];

/** Eingaben vor dem Absenden prüfen (dieselben Regeln wie der Server); der Server prüft trotzdem selbst. */
function check(mode: AuthMode, v: { email: string; name: string; password: string; code: string }): Fehler {
  const f: Fehler = {};
  const e = v.email.trim();
  if (!e) f.email = "Bitte die E-Mail-Anschrift angeben.";
  else if (!/^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[a-z]{2,}$/i.test(e)) f.email = "Bitte eine gültige E-Mail-Anschrift angeben.";
  if (mode === "registrieren") {
    const n = v.name.replace(/\s+/g, " ").trim();
    if (!n) f.name = "Bitte einen Kapitänsnamen angeben.";
    else if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,18}[\p{L}\p{N}]$/u.test(n)) f.name = "3–20 Zeichen: Buchstaben, Ziffern, Leerzeichen, Punkt, Binde- oder Unterstrich.";
    if (v.password.length < 10) f.password = "Das Passwort braucht mindestens 10 Zeichen.";
    if (v.code.trim() && !/^[A-Z0-9]{4,12}$/.test(v.code.trim())) f.code = "Der Einladungscode besteht aus Buchstaben und Ziffern.";
  }
  if (mode === "anmelden" && !v.password) f.password = "Bitte das Passwort angeben.";
  return f;
}

/** Fehlermeldung des Servers dem passenden Feld zuordnen (sonst allgemein unter dem Formular). */
function fieldOf(mode: AuthMode, msg: string): FeldKey | null {
  if (/Einladungscode/.test(msg)) return "code";
  if (/Kapitänsname/.test(msg)) return "name";
  if (/gültige E-Mail|E-Mail-Anschrift fehlt/.test(msg)) return "email";
  if (mode === "registrieren" && /Passwort/.test(msg)) return "password";
  return null;
}

export function AuthForms(props: { initial?: AuthMode; mailReady: boolean; onLoggedIn: (k: KontoState) => void }) {
  const [mode, setMode] = useState<AuthMode>(props.initial ?? "anmelden");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [fehler, setFehler] = useState<Fehler>({});
  const refs = { email: useRef<HTMLInputElement>(null), name: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null), code: useRef<HTMLInputElement>(null) };
  const b = useBusy();

  const showErrors = (f: Fehler): boolean => {
    setFehler(f);
    const first = ORDER.find((k) => f[k]);
    if (!first) return false;
    requestAnimationFrame(() => refs[first].current?.focus());
    return true;
  };
  /** Aufruf an den Server; ein Fehler, der zu einem Feld gehört, steht dort, sonst als Meldung unter dem Formular. */
  const call = async <T,>(fn: () => Promise<T>, ok?: (r: T) => string | undefined): Promise<T | undefined> => {
    const seen = { msg: "" };
    const r = await b.run(
      () =>
        fn().catch((e: Error) => {
          seen.msg = e.message;
          throw e;
        }),
      ok,
    );
    const k = r === undefined && seen.msg ? fieldOf(mode, seen.msg) : null;
    if (k) {
      b.clear();
      showErrors({ [k]: seen.msg });
    }
    return r;
  };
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
  const register = () => call(() => post<{ message: string }>("/api/konto/registrieren", { email, password, name, code }), (r) => r.message);
  const forgot = () => call(() => post<{ message: string }>("/api/konto/passwort-vergessen", { email }), (r) => r.message);
  const resend = () => b.run(() => post<{ message: string }>("/api/konto/bestaetigung-erneut", { email }), (r) => r.message);
  const submit = () => {
    b.clear();
    if (showErrors(check(mode, { email, name, password, code }))) return;
    void (mode === "anmelden" ? login() : mode === "registrieren" ? register() : forgot());
  };
  const switchTo = (m: AuthMode) => {
    setMode(m);
    setFehler({});
    setUnconfirmed(false);
    b.clear();
  };
  const edit = (k: FeldKey, set: (v: string) => void) => (v: string) => {
    set(v);
    if (fehler[k]) setFehler({ ...fehler, [k]: undefined });
  };

  return (
    <Card>
      {mode === "vergessen" ? (
        <div className="grid gap-1">
          <button type="button" onClick={() => switchTo("anmelden")} className="-ml-1 inline-flex min-h-11 items-center gap-1 justify-self-start rounded-lg px-1 text-sm font-semibold text-see" data-testid="zur-anmeldung">
            <span aria-hidden="true">◀</span> Anmelden
          </button>
          <h2 className="font-serif text-lg font-semibold">Passwort vergessen</h2>
          <p className="text-sm text-ink2">Wir schicken dir einen Link, mit dem du ein neues Passwort setzen kannst.</p>
        </div>
      ) : (
        <Segmented<AuthMode>
          label="Konto"
          value={mode}
          testId="konto-modus"
          onChange={switchTo}
          options={[
            { value: "anmelden", label: "Anmelden" },
            { value: "registrieren", label: "Registrieren" },
          ]}
        />
      )}
      <form
        className="mt-3 grid gap-3"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="E-Mail" type="email" inputMode="email" autoComplete="email" value={email} onChange={edit("email", setEmail)} maxLength={254} testId="feld-email" error={fehler.email} inputRef={refs.email} />
        {mode === "registrieren" && (
          <Field
            label="Kapitänsname"
            value={name}
            onChange={edit("name", setName)}
            maxLength={20}
            autoComplete="nickname"
            hint="3–20 Zeichen, für alle sichtbar in der Bestenliste"
            testId="feld-name"
            error={fehler.name}
            inputRef={refs.name}
          />
        )}
        {mode !== "vergessen" && (
          <Field
            label="Passwort"
            type="password"
            autoComplete={mode === "anmelden" ? "current-password" : "new-password"}
            value={password}
            onChange={edit("password", setPassword)}
            hint={mode === "registrieren" ? "mindestens 10 Zeichen" : undefined}
            testId="feld-passwort"
            error={fehler.password}
            inputRef={refs.password}
          />
        )}
        {mode === "anmelden" && (
          <button type="button" onClick={() => switchTo("vergessen")} className="-mt-2 min-h-11 justify-self-start px-1 text-sm text-see underline underline-offset-2" data-testid="passwort-vergessen">
            Passwort vergessen?
          </button>
        )}
        {mode === "registrieren" && (
          <Field label="Einladungscode" value={code} onChange={edit("code", (v) => setCode(v.toUpperCase()))} maxLength={12} autoComplete="off" hint="6 Zeichen, vom Admin" testId="feld-code" error={fehler.code} inputRef={refs.code} />
        )}
        <Button disabled={b.busy} testId="konto-absenden" onClick={submit}>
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
