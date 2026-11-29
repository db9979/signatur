// Kleine Bausteine im Stil der Seekarte: Knöpfe, Umschalter, Karten, Blatt.
import { useEffect, type ReactNode } from "react";

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  className?: string;
  testId?: string;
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
      className={`min-h-11 rounded-lg border px-4 py-2 font-semibold disabled:opacity-45 ${look} ${props.className ?? ""}`}
    >
      {props.children}
    </button>
  );
}

export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  compact?: boolean; // Aktionsleiste: kleine Knöpfe, Hinweis nur als Titel
  testId?: string;
}) {
  const c = props.compact;
  return (
    <div role="radiogroup" aria-label={props.label} data-testid={props.testId}>
      <div className={`${c ? "mb-0.5 text-[10px]" : "mb-1 text-xs"} font-semibold uppercase tracking-wide text-ink2`}>{props.label}</div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${props.options.length}, minmax(0, 1fr))` }}>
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
              className={`min-h-11 rounded-lg border px-0.5 py-1 leading-tight disabled:opacity-40 ${c ? "whitespace-nowrap px-0 text-[12px] tracking-tight [hyphens:none]" : "text-sm"} ${
                on ? "border-accent bg-accent text-on-accent" : "border-rule bg-card text-ink"
              }`}
            >
              <span className="block font-semibold">{o.label}</span>
              {o.hint && !c && <span className={`block text-[11px] ${on ? "opacity-85" : "text-ink2"}`}>{o.hint}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Chip(props: { on: boolean; label: string; hint?: string; disabled?: boolean; onClick: () => void; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.on}
      data-testid={props.testId}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`min-h-11 rounded-lg border px-3 py-1 text-left text-sm leading-tight disabled:opacity-40 ${
        props.on ? "border-moos bg-moos-bg text-ink" : "border-rule bg-card text-ink"
      }`}
    >
      <span className="block font-semibold">
        {props.on ? "● " : "○ "}
        {props.label}
      </span>
      {props.hint && <span className="block text-[11px] text-ink2">{props.hint}</span>}
    </button>
  );
}

export function Card(props: { children: ReactNode; className?: string; title?: string }) {
  return (
    <section className={`rounded-xl border border-rule bg-card p-3 ${props.className ?? ""}`}>
      {props.title && <h2 className="mb-2 font-serif text-lg font-semibold">{props.title}</h2>}
      {props.children}
    </section>
  );
}

export function Sheet(props: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { open, onClose } = props;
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
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-xl border border-rule bg-paper p-4 sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold">{props.title}</h2>
          <button type="button" aria-label="Schließen" onClick={props.onClose} className="min-h-11 min-w-11 rounded-lg text-2xl text-ink2">
            ×
          </button>
        </div>
        {props.children}
      </div>
    </div>
  );
}

export function pct(p: number): string {
  return `${Math.round(p * 100)} %`;
}
