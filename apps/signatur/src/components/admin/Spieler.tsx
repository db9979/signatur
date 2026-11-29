// Admin · Spieler: suchen, sperren/entsperren, freischalten, Kapitänsname ändern, Passwort-Rücksetzung auslösen,
// löschen; dazu Einladungscodes anlegen, Nutzung sehen, sperren.
import { useCallback, useEffect, useState } from "react";
import { del, fmtDateTime, get, post } from "../../konto/api.ts";
import { Button, Card } from "../ui.tsx";
import { Field, Status, useBusy } from "../konto/Feld.tsx";
import { Marke, Tabelle, TD, passt, useTabelle } from "./Tabelle.tsx";

interface Player {
  id: number;
  email: string;
  name: string;
  role: string;
  status: string;
  created_at: number;
  last_login: number | null;
  invite: string | null;
  runs: number;
}

const statusLook = (st: string) => (st === "aktiv" ? "ok" : st === "gesperrt" ? "gefahr" : "warn");

/** Bearbeiten eines Spielers: Name, freischalten, sperren, Passwort-Mail, löschen. */
function PlayerActions(props: { p: Player; onChanged: () => void }) {
  const p = props.p;
  const [name, setName] = useState(p.name);
  const [confirm, setConfirm] = useState(false);
  const b = useBusy();
  const act = (fn: () => Promise<{ message?: string }>, ok = "Erledigt.") => void b.run(fn, (r) => r.message ?? ok).then(props.onChanged);
  return (
    <div className="grid gap-2 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-end lg:gap-3">
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Field label="Kapitänsname" value={name} onChange={setName} maxLength={20} />
        <Button kind="ghost" onClick={() => act(() => post(`/api/admin/spieler/${p.id}/name`, { name }), "Name geändert.")}>
          Ändern
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:justify-end">
        {p.status === "unbestaetigt" && (
          <Button kind="ghost" onClick={() => act(() => post(`/api/admin/spieler/${p.id}/freischalten`), "Freigeschaltet.")}>
            Freischalten
          </Button>
        )}
        <Button kind="ghost" onClick={() => act(() => post(`/api/admin/spieler/${p.id}/sperren`, { gesperrt: p.status !== "gesperrt" }))} testId="admin-sperren">
          {p.status === "gesperrt" ? "Entsperren" : "Sperren"}
        </Button>
        <Button kind="ghost" onClick={() => act(() => post(`/api/admin/spieler/${p.id}/reset`))}>
          Passwort-Mail
        </Button>
        {confirm ? (
          <Button kind="danger" onClick={() => act(() => del(`/api/admin/spieler/${p.id}`), "Gelöscht.")}>
            Wirklich löschen
          </Button>
        ) : (
          <Button kind="danger" onClick={() => setConfirm(true)}>
            Löschen …
          </Button>
        )}
      </div>
      <div className="lg:col-span-2">
        <Status s={b} />
      </div>
    </div>
  );
}

/** Handy: Spieler als Karte zum Aufklappen. */
function PlayerCard(props: { p: Player; onChanged: () => void }) {
  const p = props.p;
  return (
    <li className="rounded-lg border border-rule bg-card p-2" data-testid="admin-spieler-zeile">
      <details>
        <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold">{p.name}</span>
          {p.role === "admin" && <Marke look="admin">Admin</Marke>}
          <Marke look={statusLook(p.status)}>{p.status}</Marke>
          <span className="w-full truncate text-xs text-ink2">
            {p.email} · {p.runs} Fahrten
          </span>
        </summary>
        <div className="mt-2 grid gap-2">
          <p className="text-xs text-ink2">
            Seit {fmtDateTime(p.created_at)} · zuletzt {fmtDateTime(p.last_login)} · Code {p.invite ?? "–"}
          </p>
          <PlayerActions p={p} onChanged={props.onChanged} />
        </div>
      </details>
    </li>
  );
}

/** PC: Spieler als Tabellenzeile; „Bearbeiten“ klappt die Handlungen darunter auf. */
function PlayerRow(props: { p: Player; onChanged: () => void }) {
  const p = props.p;
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr className={`border-t border-rule ${open ? "bg-inset" : ""}`} data-testid="admin-spieler-zeile">
        <td className={`${TD} font-semibold`}>{p.name}</td>
        <td className={`${TD} text-ink2`}>{p.email}</td>
        <td className={TD}>
          <span className="flex flex-wrap gap-1">
            {p.role === "admin" && <Marke look="admin">Admin</Marke>}
            <Marke look={statusLook(p.status)}>{p.status}</Marke>
          </span>
        </td>
        <td className={`${TD} text-right font-mono`}>{p.runs}</td>
        <td className={`${TD} text-xs whitespace-nowrap text-ink2`}>{fmtDateTime(p.created_at)}</td>
        <td className={`${TD} text-xs whitespace-nowrap text-ink2`}>{fmtDateTime(p.last_login)}</td>
        <td className={`${TD} font-mono text-xs`}>{p.invite ?? "–"}</td>
        <td className={`${TD} text-right`}>
          <button type="button" aria-expanded={open} className="min-h-11 rounded-lg px-2 text-sm underline" onClick={() => setOpen(!open)}>
            {open ? "Schließen" : "Bearbeiten"}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="bg-inset">
          <td colSpan={8} className="px-2 pb-3">
            <PlayerActions p={p} onChanged={props.onChanged} />
          </td>
        </tr>
      )}
    </>
  );
}

export function AdminSpieler() {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Player[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const table = useTabelle();
  const load = useCallback(() => {
    get<{ users: Player[] }>(`/api/admin/spieler?q=${encodeURIComponent(q)}`)
      .then((r) => (setList(r.users), setErr(null)))
      .catch((e: Error) => setErr(e.message));
  }, [q]);
  useEffect(load, [load]);
  return (
    <Card title="Spieler">
      <div className="max-w-md">
        <Field label="Suchen (Name oder E-Mail)" value={q} onChange={setQ} maxLength={60} testId="admin-suche" />
      </div>
      {err && <p className="text-sm text-siegel">{err}</p>}
      <div className="mt-2">
        {table ? (
          <Tabelle head={["Name", "E-Mail", "Zustand", "Fahrten", "Seit", "Zuletzt", "Code", ""]} testId="admin-spieler" count={list.length} empty="Keine Spieler gefunden.">
            {list.map((p) => (
              <PlayerRow key={`${p.id}-${p.status}-${p.name}`} p={p} onChanged={load} />
            ))}
          </Tabelle>
        ) : (
          <ul className="grid gap-1.5" data-testid="admin-spieler">
            {list.map((p) => (
              <PlayerCard key={`${p.id}-${p.status}-${p.name}`} p={p} onChanged={load} />
            ))}
            {!list.length && <li className="text-sm text-ink2">Keine Spieler gefunden.</li>}
          </ul>
        )}
      </div>
    </Card>
  );
}

interface Invite {
  id: number;
  code: string;
  max_uses: number;
  uses: number;
  expires_at: number | null;
  disabled: number;
  note: string;
  usedBy: { name: string; at: number }[];
}

export function AdminCodes() {
  const [list, setList] = useState<Invite[]>([]);
  const [anzahl, setAnzahl] = useState("5");
  const [tage, setTage] = useState("14");
  const [notiz, setNotiz] = useState("");
  const [q, setQ] = useState("");
  const b = useBusy();
  const table = useTabelle();
  const load = useCallback(() => void get<{ invites: Invite[] }>("/api/admin/einladungen").then((r) => setList(r.invites)).catch(() => undefined), []);
  useEffect(load, [load]);
  const shown = list.filter((c) => passt(q, c.code, c.note, ...c.usedBy.map((u) => u.name)));
  const toggle = (c: Invite) => void post(`/api/admin/einladungen/${c.id}/sperren`, { gesperrt: !c.disabled }).then(load);
  const state = (c: Invite) => (c.disabled ? "gesperrt" : c.expires_at !== null && c.expires_at < Date.now() ? "abgelaufen" : c.uses >= c.max_uses ? "verbraucht" : "offen");
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] lg:items-start">
      <Card title="Neuer Code">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          <Field label="Anzahl" value={anzahl} onChange={setAnzahl} inputMode="numeric" maxLength={3} testId="code-anzahl" />
          <Field label="Gültig (Tage, 0 = immer)" value={tage} onChange={setTage} inputMode="numeric" maxLength={3} />
          <div className="col-span-2 lg:col-span-1">
            <Field label="Notiz" value={notiz} onChange={setNotiz} maxLength={80} />
          </div>
        </div>
        <Button
          className="mt-2 w-full"
          testId="code-anlegen"
          onClick={() => void b.run(() => post<{ code: string }>("/api/admin/einladungen", { anzahl: Number(anzahl), tage: Number(tage), notiz }), (r) => `Neuer Code: ${r.code}`).then(load)}
        >
          Code anlegen
        </Button>
        <div className="mt-2">
          <Status s={b} testId="code" />
        </div>
      </Card>
      <Card title="Einladungscodes" className="min-w-0">
        <div className="max-w-md">
          <Field label="Suchen (Code, Notiz, Name)" value={q} onChange={setQ} maxLength={60} />
        </div>
        <div className="mt-2">
          {table ? (
            <Tabelle head={["Code", "Zustand", "Genutzt", "Ablauf", "Notiz", "Genutzt von", ""]} testId="codes" count={shown.length} empty="Keine Codes.">
              {shown.map((c) => (
                <tr key={c.id} className="border-t border-rule">
                  <td className={`${TD} font-mono text-base font-semibold ${state(c) === "offen" ? "" : "text-ink2 line-through"}`} data-testid="code-wert">
                    {c.code}
                  </td>
                  <td className={TD}>
                    <Marke look={state(c) === "offen" ? "ok" : state(c) === "gesperrt" ? "gefahr" : "aus"}>{state(c)}</Marke>
                  </td>
                  <td className={`${TD} font-mono`}>
                    {c.uses}/{c.max_uses}
                  </td>
                  <td className={`${TD} text-xs whitespace-nowrap`}>{c.expires_at ? fmtDateTime(c.expires_at) : "ohne Ablauf"}</td>
                  <td className={`${TD} text-xs`}>{c.note || "–"}</td>
                  <td className={`${TD} text-xs text-ink2`}>{c.usedBy.map((u) => u.name).join(", ") || "–"}</td>
                  <td className={`${TD} text-right`}>
                    <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => toggle(c)}>
                      {c.disabled ? "entsperren" : "sperren"}
                    </button>
                  </td>
                </tr>
              ))}
            </Tabelle>
          ) : (
            <ul className="grid gap-1.5" data-testid="codes">
              {shown.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-rule p-2 text-sm">
                  <span className={`font-mono text-base font-semibold ${state(c) === "offen" ? "" : "text-ink2 line-through"}`} data-testid="code-wert">
                    {c.code}
                  </span>
                  <Marke look={state(c) === "offen" ? "ok" : state(c) === "gesperrt" ? "gefahr" : "aus"}>{state(c)}</Marke>
                  <button type="button" className="ml-auto min-h-11 px-2 text-sm underline" onClick={() => toggle(c)}>
                    {c.disabled ? "entsperren" : "sperren"}
                  </button>
                  <span className="w-full text-xs text-ink2">
                    {c.uses}/{c.max_uses} genutzt · {c.expires_at ? `bis ${fmtDateTime(c.expires_at)}` : "ohne Ablauf"}
                    {c.note ? ` · ${c.note}` : ""}
                    {c.usedBy.length > 0 ? ` · genutzt von ${c.usedBy.map((u) => u.name).join(", ")}` : ""}
                  </span>
                </li>
              ))}
              {!shown.length && <li className="text-sm text-ink2">Keine Codes.</li>}
            </ul>
          )}
        </div>
      </Card>
    </div>
  );
}
