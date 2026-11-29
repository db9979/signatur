// Admin · Spieler: suchen, sperren/entsperren, freischalten, Kapitänsname ändern, Passwort-Rücksetzung auslösen,
// löschen; dazu Einladungscodes anlegen, Nutzung sehen, sperren.
import { useCallback, useEffect, useState } from "react";
import { del, fmtDateTime, get, post } from "../../konto/api.ts";
import { Button, Card } from "../ui.tsx";
import { Field, Status, useBusy } from "../konto/Feld.tsx";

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

function PlayerRow(props: { p: Player; onChanged: () => void }) {
  const p = props.p;
  const [name, setName] = useState(p.name);
  const [confirm, setConfirm] = useState(false);
  const b = useBusy();
  const act = (fn: () => Promise<{ message?: string }>, ok = "Erledigt.") => void b.run(fn, (r) => r.message ?? ok).then(props.onChanged);
  return (
    <li className="rounded-lg border border-rule p-2" data-testid="admin-spieler-zeile">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-2">
          <span className="font-semibold">{p.name}</span>
          <span className="text-xs text-ink2">{p.email}</span>
          {p.role === "admin" && <span className="rounded bg-brass px-1 text-xs text-paper">Admin</span>}
          <span className={`rounded border px-1 text-xs ${p.status === "aktiv" ? "border-moos text-moos" : p.status === "gesperrt" ? "border-siegel text-siegel" : "border-warn text-warn"}`}>{p.status}</span>
          <span className="text-xs text-ink2">{p.runs} Fahrten</span>
        </summary>
        <div className="mt-2 grid gap-2 text-sm">
          <p className="text-xs text-ink2">
            Seit {fmtDateTime(p.created_at)} · zuletzt {fmtDateTime(p.last_login)} · Code {p.invite ?? "–"}
          </p>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <Field label="Kapitänsname" value={name} onChange={setName} maxLength={20} />
            <Button kind="ghost" onClick={() => act(() => post(`/api/admin/spieler/${p.id}/name`, { name }), "Name geändert.")}>
              Ändern
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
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
          <Status s={b} />
        </div>
      </details>
    </li>
  );
}

export function AdminSpieler() {
  const [q, setQ] = useState("");
  const [list, setList] = useState<Player[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    get<{ users: Player[] }>(`/api/admin/spieler?q=${encodeURIComponent(q)}`)
      .then((r) => (setList(r.users), setErr(null)))
      .catch((e: Error) => setErr(e.message));
  }, [q]);
  useEffect(load, [load]);
  return (
    <Card title="Spieler">
      <Field label="Suchen (Name oder E-Mail)" value={q} onChange={setQ} maxLength={60} testId="admin-suche" />
      {err && <p className="text-sm text-siegel">{err}</p>}
      <ul className="mt-2 grid gap-1.5" data-testid="admin-spieler">
        {list.map((p) => (
          <PlayerRow key={`${p.id}-${p.status}-${p.name}`} p={p} onChanged={load} />
        ))}
        {!list.length && <li className="text-sm text-ink2">Keine Spieler gefunden.</li>}
      </ul>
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
  const b = useBusy();
  const load = useCallback(() => void get<{ invites: Invite[] }>("/api/admin/einladungen").then((r) => setList(r.invites)).catch(() => undefined), []);
  useEffect(load, [load]);
  return (
    <Card title="Einladungscodes">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_2fr]">
        <Field label="Anzahl" value={anzahl} onChange={setAnzahl} inputMode="numeric" maxLength={3} testId="code-anzahl" />
        <Field label="Gültig (Tage, 0 = immer)" value={tage} onChange={setTage} inputMode="numeric" maxLength={3} />
        <Field label="Notiz" value={notiz} onChange={setNotiz} maxLength={80} />
      </div>
      <Button
        className="mt-2 w-full"
        testId="code-anlegen"
        onClick={() => void b.run(() => post<{ code: string }>("/api/admin/einladungen", { anzahl: Number(anzahl), tage: Number(tage), notiz }), (r) => `Neuer Code: ${r.code}`).then(load)}
      >
        Code anlegen
      </Button>
      <Status s={b} testId="code" />
      <ul className="mt-2 grid gap-1.5" data-testid="codes">
        {list.map((c) => {
          const expired = c.expires_at !== null && c.expires_at < Date.now();
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule pt-1.5 text-sm">
              <span className={`font-mono text-base font-semibold ${c.disabled || expired ? "text-ink2 line-through" : ""}`} data-testid="code-wert">
                {c.code}
              </span>
              <span className="text-xs">
                {c.uses}/{c.max_uses} genutzt · {c.expires_at ? `bis ${fmtDateTime(c.expires_at)}` : "ohne Ablauf"}
                {c.note ? ` · ${c.note}` : ""}
              </span>
              <button type="button" className="ml-auto min-h-11 px-2 text-xs underline" onClick={() => void post(`/api/admin/einladungen/${c.id}/sperren`, { gesperrt: !c.disabled }).then(load)}>
                {c.disabled ? "entsperren" : "sperren"}
              </button>
              {c.usedBy.length > 0 && <span className="w-full text-xs text-ink2">genutzt von {c.usedBy.map((u) => u.name).join(", ")}</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
