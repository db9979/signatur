// Kleine Bausteine im Stil der Seekarte: Knöpfe, zwei Auswahlstile (Einzelwahl: Rahmen + ●; Schalter mit Riegel),
// Karten, Blatt mit Fokusfalle, Rückfrage und der einheitliche Rückweg „◀ Elternseite“ oben links.
// Navy gefüllt sind nur Handlungen (Button primary), nie gewählte Optionen.
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useBackClose } from "../navigation.ts";

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  className?: string;
  testId?: string;
  ariaLabel?: string;
}) {
  const kind = props.kind ?? "primary";
  const look =
    kind === "primary"
      ? "bg-accent text-on-accent border-accent"
      : kind === "danger"
        ? "bg-siegel-bg text-siegel border-siegel"
        : "bg-card text-ink border-rule2";
  return (
    <button
      type="button"
      data-testid={props.testId}
      disabled={props.disabled}
      onClick={props.onClick}
      aria-label={props.ariaLabel}
      className={`min-h-11 rounded-lg border px-4 py-2 font-semibold disabled:opacity-45 ${look} ${props.className ?? ""}`}
    >
      {props.children}
    </button>
  );
}

/** Aussehen einer Einzelwahl-Option (Rahmen + ●): gewählt mit kräftigem Rahmen, nie navy gefüllt. */
export function choiceLook(on: boolean): string {
  return on ? "border-accent bg-inset text-ink ring-1 ring-accent" : "border-rule2 bg-card text-ink";
}

/** Punkt der Einzelwahl (● gewählt, ○ frei). */
export function Dot({ on, className }: { on: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-accent" : "border-rule2"} ${className ?? ""}`}>
      {on && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
    </span>
  );
}

export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  compact?: boolean; // Aktionsleiste: kleine Knöpfe, Hinweis nur als Titel
  testId?: string;
  labelExtra?: ReactNode; // rechts neben der Überschrift (z. B. Batterie)
  columns?: number; // Spalten je Zeile (Standard: alle in einer Zeile)
}) {
  const c = props.compact;
  return (
    <div role="radiogroup" aria-label={props.label} data-testid={props.testId}>
      <div className={`${c ? "mb-0.5 text-xs" : "mb-1 text-xs"} flex items-baseline justify-between gap-1 font-semibold uppercase tracking-wide text-ink2`}>
        <span>{props.label}</span>
        {props.labelExtra}
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${props.columns ?? props.options.length}, minmax(0, 1fr))` }}>
        {props.options.map((o) => {
          const on = o.value === props.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={o.disabled}
              title={c ? o.hint : undefined}
              onClick={() => props.onChange(o.value)}
              className={`min-h-11 rounded-lg border px-0.5 py-1 leading-tight disabled:opacity-40 ${c ? "whitespace-nowrap px-0 text-[12px] tracking-tight [hyphens:none]" : "text-sm"} ${choiceLook(on)}`}
            >
              <span className={`flex min-w-0 items-center justify-center gap-1 font-semibold ${c ? "overflow-hidden text-ellipsis" : ""}`}>
                {/* Aktionsleiste: kein Punkt – zu eng; gewählt erkennt man am Rahmen und am Grund */}
                {!c && <Dot on={on} />}
                <span className={c ? "min-w-0 truncate" : ""}>{o.label}</span>
              </span>
              {o.hint && !c && <span className="block text-[12px] text-ink2">{o.hint}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Schalter (an/aus) mit Riegel – deutlich anders als die Einzelwahl. */
export function Chip(props: { on: boolean; label: string; hint?: string; disabled?: boolean; onClick: () => void; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on}
      data-testid={props.testId}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`flex min-h-11 items-start gap-2 rounded-lg border px-2.5 py-1.5 text-left text-sm leading-tight disabled:opacity-40 ${props.on ? "border-moos bg-moos-bg text-ink" : "border-rule2 bg-card text-ink"}`}
    >
      <Riegel on={props.on} />
      <span className="min-w-0">
        <span className="block font-semibold">{props.label}</span>
        {props.hint && <span className="block text-[12px] text-ink2">{props.hint}</span>}
      </span>
    </button>
  );
}

/** Riegel eines Schalters: Knopf links = aus, rechts = an. */
export function Riegel({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={`relative mt-0.5 inline-block h-4 w-7 shrink-0 rounded-full border ${on ? "border-moos bg-moos" : "border-rule2 bg-track"}`}>
      <span className={`absolute top-[1px] h-3 w-3 rounded-full bg-card shadow ${on ? "left-[0.8rem]" : "left-[1px]"}`} />
    </span>
  );
}

export function Card(props: { children: ReactNode; className?: string; title?: string; testId?: string }) {
  return (
    <section className={`rounded-xl border border-rule bg-card p-3 ${props.className ?? ""}`} data-testid={props.testId}>
      {props.title && <h2 className="mb-2 font-serif text-lg font-semibold">{props.title}</h2>}
      {props.children}
    </section>
  );
}

/** Einheitlicher Rückweg oben links: „◀ Elternseite“. */
export function BackLink(props: { label: string; onClick: () => void; testId?: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`-ml-1 inline-flex min-h-11 items-center gap-1 justify-self-start self-start rounded-lg px-1 text-sm font-semibold text-see ${props.className ?? ""}`}
      data-testid={props.testId ?? "zurueck"}
    >
      <span aria-hidden="true">◀</span> {props.label}
    </button>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Fokus in einem Dialog halten (Tab läuft im Kreis), beim Öffnen hinein, beim Schließen zurück. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const el = ref.current;
    if (!el) return;
    const before = document.activeElement as HTMLElement | null;
    const first = el.querySelector<HTMLElement>("[data-autofocus]") ?? el;
    first.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !el.isConnected) return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.getClientRects().length > 0);
      if (!items.length) return;
      const a = items[0] as HTMLElement;
      const z = items[items.length - 1] as HTMLElement;
      const inside = el.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === a || document.activeElement === el || !inside)) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && (document.activeElement === z || !inside)) {
        e.preventDefault();
        a.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (before && before !== document.body && document.contains(before)) before.focus({ preventScroll: true });
    };
  }, [active, ref]);
}

export function Sheet(props: { open: boolean; title: string; onClose: () => void; children: ReactNode; testId?: string; head?: ReactNode }) {
  const { open, onClose } = props;
  const box = useRef<HTMLDivElement | null>(null);
  useFocusTrap(box, open);
  useBackClose(open, onClose);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // Seite dahinter nicht mitscrollen
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center" onClick={props.onClose}>
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-xl border border-rule bg-paper p-4 outline-none sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
        data-testid={props.testId}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          {props.head ?? <h2 className="font-serif text-xl font-semibold">{props.title}</h2>}
          <button type="button" onClick={props.onClose} className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-semibold text-see" data-testid="blatt-zu">
            Schließen ✕
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

/** Rückfrage vor einer folgenreichen Handlung (Fahrt abbrechen, laufende Fahrt ersetzen, Fahrt verlassen). */
export function Confirm(props: { open: boolean; title: string; text: ReactNode; yes: string; no?: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  const box = useRef<HTMLDivElement | null>(null);
  useFocusTrap(box, props.open);
  const { open, onNo } = props;
  useBackClose(open, onNo);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onNo();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onNo]);
  if (!props.open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={props.onNo}>
      <div
        ref={box}
        role="alertdialog"
        aria-modal="true"
        aria-label={props.title}
        tabIndex={-1}
        className="w-full max-w-sm rounded-xl border border-rule2 bg-paper p-4 shadow-xl outline-none"
        onClick={(e) => e.stopPropagation()}
        data-testid="rueckfrage"
      >
        <h2 className="font-serif text-xl font-semibold">{props.title}</h2>
        <div className="mt-1 text-sm">{props.text}</div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button kind="ghost" onClick={props.onNo} testId="rueckfrage-nein">
            {props.no ?? "Abbrechen"}
          </Button>
          <Button kind={props.danger ? "danger" : "primary"} onClick={props.onYes} testId="rueckfrage-ja">
            {props.yes}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function pct(p: number): string {
  return `${Math.round(p * 100)} %`;
}
