// Benachrichtigungen je Art, E-Mail und Push getrennt; Push auf diesem Gerät einschalten und testen. Gezeigt werden nur
// Schalter, die es schon gibt: Arten der Briefwechsel-Partien erst mit den Partien, Push nur, wenn der Browser es kann.
import { useEffect, useState } from "react";
import { KIND_NAMES, post, put, type NotifyKind, type Prefs } from "../../konto/api.ts";
import { currentSubscription, disablePush, enablePush, pushSupported } from "../../konto/push.ts";
import { Button, Card, Chip } from "../ui.tsx";
import { Status, useBusy } from "./Feld.tsx";

const KINDS: NotifyKind[] = ["turn", "reminder", "end", "invite", "weekly"];
const SOON: Partial<Record<NotifyKind, boolean>> = { turn: true, reminder: true, end: true, invite: true };
const READY = KINDS.filter((k) => !SOON[k]);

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
  const canPush = pushSupported();
  const cols = canPush ? "grid-cols-[minmax(0,1fr)_auto_auto]" : "grid-cols-[minmax(0,1fr)_auto]";
  return (
    <Card title="Benachrichtigungen">
      <p className="mb-2 text-xs text-ink2">Jede Mail enthält einen Abmelde-Link. „Du bist dran“, Erinnerung, Ergebnis und Einladung kommen mit den Briefwechsel-Partien.</p>
      <div className={`grid ${cols} items-center gap-x-2 gap-y-1.5 text-sm`} data-testid="benachrichtigungen">
        <span />
        <span className="w-24 text-center text-xs font-semibold uppercase tracking-wide text-ink2">E-Mail</span>
        {canPush && <span className="w-24 text-center text-xs font-semibold uppercase tracking-wide text-ink2">Push</span>}
        {READY.map((k) => (
          <div key={k} className="contents">
            <span className="min-w-0">{KIND_NAMES[k]}</span>
            <span className="grid w-24">
              <Chip on={props.prefs.mail[k]} label={props.prefs.mail[k] ? "an" : "aus"} onClick={() => toggle("mail", k)} testId={`mail-${k}`} />
            </span>
            {canPush && (
              <span className="grid w-24">
                <Chip on={props.prefs.push[k]} label={props.prefs.push[k] ? "an" : "aus"} onClick={() => toggle("push", k)} testId={`push-${k}`} />
              </span>
            )}
          </div>
        ))}
      </div>
      <Status s={b} />
      {canPush ? (
        <div className="mt-3 grid gap-2 border-t border-rule pt-3">
          <p className="text-sm">
            Push auf diesem Gerät: <span className="font-semibold">{here ? "an" : "aus"}</span>
          </p>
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
          <Status s={push} />
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink2">Push-Benachrichtigungen kann dieser Browser nicht (auf dem iPhone erst nach „Zum Home-Bildschirm“).</p>
      )}
    </Card>
  );
}
