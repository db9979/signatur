// Admin · E-Mail (SMTP, Testmail, Versandprotokoll), Bestenliste (Einträge entfernen) und Betrieb (Version,
// Datenbankgröße, Sicherungen, Sicherung jetzt).
import { useCallback, useEffect, useState } from "react";
import { fmtBytes, fmtDateTime, get, post, put } from "../../konto/api.ts";
import { Button, Card, Segmented } from "../ui.tsx";
import { Field, Note, Status, useBusy } from "../konto/Feld.tsx";
import { Marke, Tabelle, TD, passt, useTabelle } from "./Tabelle.tsx";
import { UeberwachungKarte, type UeberwachungDaten } from "./Ueberwachung.tsx";

type Security = "tls" | "starttls" | "keine";
interface MailInfo {
  settings: { host: string; port: number; security: Security; user: string; from: string; hasPassword: boolean };
  mode: string;
  appSecret: boolean;
  blocked: string | null;
}
interface LogRow {
  id: number;
  at: number;
  to_addr: string;
  kind: string;
  subject: string;
  ok: number;
  error: string | null;
}

export function AdminMail() {
  const [info, setInfo] = useState<MailInfo | null>(null);
  const [f, setF] = useState({ host: "", port: "587", security: "starttls" as Security, user: "", password: "", from: "" });
  const [log, setLog] = useState<LogRow[]>([]);
  const [to, setTo] = useState("");
  const save = useBusy();
  const test = useBusy();
  const table = useTabelle();
  const load = useCallback(() => {
    void get<MailInfo>("/api/admin/mail").then((r) => {
      setInfo(r);
      setF((x) => ({ ...x, host: r.settings.host, port: String(r.settings.port), security: r.settings.security, user: r.settings.user, from: r.settings.from, password: "" }));
    });
    void get<{ log: LogRow[] }>("/api/admin/mail/protokoll").then((r) => setLog(r.log));
  }, []);
  useEffect(load, [load]);
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(340px,440px)_minmax(0,1fr)] lg:items-start">
      <Card title="E-Mail (SMTP)">
        {info?.blocked && <Note kind="fehler">{info.blocked}</Note>}
        {info && info.mode !== "smtp" && <p className="text-xs text-ink2">Betriebsart: {info.mode === "datei" ? "Testbetrieb – Mails landen als Datei im Datenordner" : "Versand aus"}.</p>}
        <div className="mt-2 grid gap-2 sm:grid-cols-[2fr_1fr]">
          <Field label="SMTP-Server" value={f.host} onChange={(host) => setF({ ...f, host })} testId="smtp-host" />
          <Field label="Port" value={f.port} onChange={(port) => setF({ ...f, port })} inputMode="numeric" maxLength={5} />
        </div>
        <div className="mt-2">
          <Segmented<Security>
            label="Verschlüsselung"
            value={f.security}
            onChange={(security) => setF({ ...f, security })}
            options={[
              { value: "starttls", label: "STARTTLS", hint: "Port 587" },
              { value: "tls", label: "TLS", hint: "Port 465" },
              { value: "keine", label: "keine", hint: "nur intern" },
            ]}
          />
        </div>
        <div className="mt-2 grid items-start gap-2 sm:grid-cols-2">
          <Field label="Benutzer" value={f.user} onChange={(user) => setF({ ...f, user })} autoComplete="off" />
          <Field
            label="Passwort"
            type="password"
            autoComplete="new-password"
            value={f.password}
            onChange={(password) => setF({ ...f, password })}
            hint={info?.settings.hasPassword ? "gespeichert (verschlüsselt) – leer lassen = unverändert" : "wird mit APP_SECRET verschlüsselt gespeichert"}
          />
        </div>
        <div className="mt-2">
          <Field label="Absender" value={f.from} onChange={(from) => setF({ ...f, from })} hint="z. B. Signatur <signatur@example.org>" testId="smtp-absender" />
        </div>
        <Button
          className="mt-2 w-full"
          testId="smtp-speichern"
          onClick={() =>
            void save
              .run(() => put("/api/admin/mail", { host: f.host, port: Number(f.port), security: f.security, user: f.user, from: f.from, ...(f.password ? { password: f.password } : {}) }), () => "Gespeichert.")
              .then(load)
          }
        >
          Speichern
        </Button>
        <Status s={save} />
      </Card>
      <div className="grid min-w-0 grid-cols-1 content-start gap-3">
        <Card title="Testversand">
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <Field label="Testmail an (leer = an dich)" type="email" value={to} onChange={setTo} />
            <Button kind="ghost" testId="testmail" onClick={() => void test.run(() => post<{ message: string }>("/api/admin/mail/test", to ? { to } : {}), (r) => r.message).then(load)}>
              Testmail
            </Button>
          </div>
          <div className="mt-2 grid gap-2">
            <Status s={test} testId="testmail" />
            <Button kind="ghost" className="w-full" onClick={() => void test.run(() => post<{ message: string }>("/api/admin/wochenrueckblick"), (r) => r.message).then(load)}>
              Wochenrückblick jetzt verschicken
            </Button>
          </div>
        </Card>
        <Card title="Versandprotokoll">
          {table ? (
            <Tabelle head={["Zeit", "Art", "An und Betreff", "Ergebnis"]} testId="mail-protokoll" count={log.length} empty="Noch nichts verschickt.">
              {log.map((l) => (
                <tr key={l.id} className="border-t border-rule text-xs">
                  <td className={`${TD} font-mono whitespace-nowrap`}>{fmtDateTime(l.at)}</td>
                  <td className={`${TD} whitespace-nowrap`}>{l.kind}</td>
                  <td className={`${TD} w-full max-w-0`}>
                    <span className="block truncate">{l.to_addr}</span>
                    <span className="block truncate text-ink2">{l.subject}</span>
                  </td>
                  <td className={TD}>{l.ok ? <Marke look="ok">verschickt</Marke> : <span className="text-siegel">Fehler: {l.error ?? "?"}</span>}</td>
                </tr>
              ))}
            </Tabelle>
          ) : (
            <ul className="grid gap-1 text-xs" data-testid="mail-protokoll">
              {log.map((l) => (
                <li key={l.id} className={`border-t border-rule pt-1 ${l.ok ? "" : "text-siegel"}`}>
                  <span className="font-mono">{fmtDateTime(l.at)}</span> · {l.kind} · {l.to_addr} · {l.ok ? "verschickt" : `Fehler: ${l.error ?? "?"}`}
                  <span className="block truncate text-ink2">{l.subject}</span>
                </li>
              ))}
              {!log.length && <li className="text-ink2">Noch nichts verschickt.</li>}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

interface RunRow {
  id: number;
  name: string;
  created_at: number;
  daily: string | null;
  ship: string;
  difficulty: string;
  mission: string;
  theater: string;
  score: number;
  rank: string;
  first_daily: number;
  hidden: number;
}

export function AdminFahrten(props: { onView: (id: number) => void }) {
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [q, setQ] = useState("");
  const table = useTabelle();
  const load = useCallback(() => void get<{ runs: RunRow[] }>("/api/admin/fahrten").then((r) => setRuns(r.runs)), []);
  useEffect(load, [load]);
  const shown = runs.filter((r) => passt(q, r.name, r.mission, r.ship, r.daily));
  const art = (r: RunRow) => (r.daily ? `Tag ${r.daily}${r.first_daily ? "" : " (Wiederholung)"}` : "frei");
  const view = (r: RunRow) => (
    <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => props.onView(r.id)}>
      ansehen
    </button>
  );
  const hide = (r: RunRow) => (
    <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => void post(`/api/admin/fahrten/${r.id}/entfernen`, r.hidden ? { wiederherstellen: true } : {}).then(load)} data-testid="fahrt-entfernen">
      {r.hidden ? "wiederherstellen" : "entfernen"}
    </button>
  );
  return (
    <Card title="Eingereichte Fahrten">
      <div className="max-w-md">
        <Field label="Suchen (Name, Mission, Schiff, Tag)" value={q} onChange={setQ} maxLength={60} />
      </div>
      <div className="mt-2">
        {table ? (
          <Tabelle head={["Kapitän", "Art", "Mission", "Schiff", "Stufe", "Punkte", "Eingereicht", ""]} testId="admin-fahrten" count={shown.length} empty="Keine Fahrten.">
            {shown.map((r) => (
              <tr key={r.id} className={`border-t border-rule ${r.hidden ? "text-ink2 line-through" : ""}`}>
                <td className={`${TD} font-semibold`}>{r.name}</td>
                <td className={`${TD} text-xs`}>{art(r)}</td>
                <td className={TD}>{r.mission}</td>
                <td className={TD}>{r.ship}</td>
                <td className={TD}>{r.difficulty}</td>
                <td className={`${TD} text-right font-mono`}>{r.score}</td>
                <td className={`${TD} text-xs whitespace-nowrap text-ink2`}>{fmtDateTime(r.created_at)}</td>
                <td className={`${TD} text-right whitespace-nowrap`}>
                  {view(r)}
                  {hide(r)}
                </td>
              </tr>
            ))}
          </Tabelle>
        ) : (
          <ul className="grid gap-1.5 text-sm" data-testid="admin-fahrten">
            {shown.map((r) => (
              <li key={r.id} className={`rounded-lg border border-rule p-2 ${r.hidden ? "text-ink2 line-through" : ""}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{r.name}</span>
                  <span className="font-mono">{r.score} P.</span>
                </div>
                <div className="text-xs text-ink2">
                  {art(r)} · {r.mission} · {r.ship} · {r.difficulty}
                </div>
                <div className="-mb-1 flex justify-end gap-1">
                  {view(r)}
                  {hide(r)}
                </div>
              </li>
            ))}
            {!shown.length && <li className="text-ink2">Keine Fahrten.</li>}
          </ul>
        )}
      </div>
    </Card>
  );
}

interface Ops extends UeberwachungDaten {
  version: string;
  rulesVersion: number;
  schema: number;
  node: string;
  dbSize: number;
  lastBackup: number | null;
  backups: { file: string; size: number; at: number }[];
  weeklyLast: string | null;
  users: number;
  runs: number;
  invites: number;
  mailMode: string;
  appSecret: boolean;
  uptime: number;
}

export function AdminBetrieb() {
  const [ops, setOps] = useState<Ops | null>(null);
  const b = useBusy();
  useEffect(() => void get<Ops>("/api/admin/betrieb").then(setOps), []);
  if (!ops) return <Card title="Betrieb">…</Card>;
  const rows: [string, string][] = [
    ["Version", `${ops.version} · Regeln ${ops.rulesVersion} · Schema ${ops.schema} · Node ${ops.node}`],
    ["Datenbank", fmtBytes(ops.dbSize)],
    ["Spieler / Fahrten / Codes", `${ops.users} / ${ops.runs} / ${ops.invites}`],
    ["Letzte Sicherung", fmtDateTime(ops.lastBackup)],
    ["Wochenrückblick zuletzt", ops.weeklyLast ?? "–"],
    ["Mailversand", `${ops.mailMode}${ops.appSecret ? "" : " · APP_SECRET fehlt"}`],
    ["Laufzeit", `${Math.round(ops.uptime / 3600)} h`],
  ];
  return (
    <div className="grid gap-3 lg:grid-cols-2 lg:items-start">
      <Card title="Betrieb">
        <table className="w-full text-sm" data-testid="betrieb">
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-rule">
                <td className="py-1 pr-2 text-ink2">{k}</td>
                <td className="py-1 font-mono text-xs">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <UeberwachungKarte ops={ops} onOps={setOps} />
      <Card title="Sicherungen">
        <Button className="w-full" testId="sicherung-jetzt" onClick={() => void b.run(() => post<Ops & { message: string }>("/api/admin/betrieb/sicherung"), (r) => (setOps(r), r.message))}>
          Sicherung jetzt
        </Button>
        <div className="mt-2">
          <Status s={b} testId="sicherung" />
        </div>
        <ul className="mt-2 grid gap-0.5 text-xs text-ink2">
          {ops.backups.map((x) => (
            <li key={x.file} className="flex justify-between gap-2 border-t border-rule pt-0.5 font-mono">
              <span className="min-w-0 truncate">{x.file}</span>
              <span className="shrink-0">{fmtBytes(x.size)}</span>
            </li>
          ))}
          {!ops.backups.length && <li>Noch keine Sicherung.</li>}
        </ul>
      </Card>
    </div>
  );
}
