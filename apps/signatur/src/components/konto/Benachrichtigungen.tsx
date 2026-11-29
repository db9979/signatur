// Benachrichtigungen je Art, E-Mail und Push getrennt; Push auf diesem Gerät einschalten und testen.
import { useEffect, useState } from "react";
import { KIND_NAMES, post, put, type NotifyKind, type Prefs } from "../../konto/api.ts";
import { currentSubscription, disablePush, enablePush, pushSupported } from "../../konto/push.ts";
import { Button, Card, Chip } from "../ui.tsx";
import { Status, useBusy } from "./Feld.tsx";

const KINDS: NotifyKind[] = ["turn", "reminder", "end", "invite", "weekly"];
const SOON: Partial<Record<NotifyKind, boolean>> = { turn: true, reminder: true, end: true, invite: true };

export function NotifySettings(props: { prefs: Prefs; onPrefs: (p: Prefs) => void }) {
  const b = useBusy();
  const push = useBusy();
  const [here, setHere] = useState<boolean | null>(null);
  useEffect(() => {
    void currentSubscription()
      .then((s) => setHere(!!s))
      .catch(() => setHere(false));
  }, []);
  const toggle = (ch: "mail" | "push", k: NotifyKind) =>
    void b.run(async () => {
      const r = await put<{ prefs: Prefs }>("/api/konto/einstellungen", { [ch]: { [k]: !props.prefs[ch][k] } });
      props.onPrefs(r.prefs);
    });
  return (
    <Card title="Benachrichtigungen">
      <p className="mb-2 text-xs text-ink2">Jede Mail enthält einen Abmelde-Link. „Du bist dran“, Erinnerung, Ergebnis und Einladung kommen mit den Briefwechsel-Partien (0.6.0).</p>
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-2 gap-y-1.5 text-sm" data-testid="benachrichtigungen">
        <span />
        <span className="w-[4.5rem] text-center sm:w-24 text-xs font-semibold uppercase tracking-wide text-ink2">E-Mail</span>
        <span className="w-[4.5rem] text-center sm:w-24 text-xs font-semibold uppercase tracking-wide text-ink2">Push</span>
        {KINDS.map((k) => (
          <div key={k} className="contents">
            <span className="min-w-0">
              {KIND_NAMES[k]}
              {SOON[k] && <span className="block text-xs text-ink2">ab 0.6.0</span>}
            </span>
            <span className="grid w-[4.5rem] sm:w-24">
              <Chip on={props.prefs.mail[k]} label={props.prefs.mail[k] ? "an" : "aus"} onClick={() => toggle("mail", k)} testId={`mail-${k}`} />
            </span>
            <span className="grid w-[4.5rem] sm:w-24">
              <Chip on={props.prefs.push[k]} label={props.prefs.push[k] ? "an" : "aus"} onClick={() => toggle("push", k)} testId={`push-${k}`} />
            </span>
          </div>
        ))}
      </div>
      <Status s={b} />
      <div className="mt-3 grid gap-2 border-t border-rule pt-3">
        <p className="text-sm">
          Push auf diesem Gerät: <span className="font-semibold">{!pushSupported() ? "nicht möglich" : here ? "an" : "aus"}</span>
        </p>
        {pushSupported() && (
          <div className="grid grid-cols-2 gap-2">
            {here ? (
              <Button kind="ghost" onClick={() => void push.run(async () => (await disablePush(), setHere(false), "Push auf diesem Gerät aus."), (m) => m)}>
                Push ausschalten
              </Button>
            ) : (
              <Button kind="ghost" onClick={() => void push.run(async () => { const n = await enablePush(); setHere(true); return `Push an (${n} Gerät${n === 1 ? "" : "e"}).`; }, (m) => m)} testId="push-an">
                Push einschalten
              </Button>
            )}
            <Button kind="ghost" disabled={!here} onClick={() => void push.run(() => post<{ delivered: number }>("/api/push/test"), () => "Testpush verschickt.")} testId="push-test">
              Testpush
            </Button>
          </div>
        )}
        <Status s={push} />
      </div>
    </Card>
  );
}
