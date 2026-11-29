// Eingabefeld und Meldungszeile für Konto- und Admin-Formulare.
import { useState, type ReactNode } from "react";

export function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  maxLength?: number;
  hint?: string;
  testId?: string;
  inputMode?: "text" | "email" | "numeric";
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink2">{props.label}</span>
      <input
        type={props.type ?? "text"}
        value={props.value}
        autoComplete={props.autoComplete}
        maxLength={props.maxLength ?? 200}
        inputMode={props.inputMode}
        onChange={(e) => props.onChange(e.target.value)}
        data-testid={props.testId}
        className="min-h-11 min-w-0 rounded-lg border border-rule bg-card px-3 text-base"
      />
      {props.hint && <span className="text-xs text-ink2">{props.hint}</span>}
    </label>
  );
}

export function Note(props: { kind: "ok" | "fehler"; children: ReactNode; testId?: string }) {
  return (
    <p role={props.kind === "fehler" ? "alert" : "status"} data-testid={props.testId} className={`rounded-lg border-l-4 px-3 py-2 text-sm ${props.kind === "ok" ? "border-moos bg-moos-bg" : "border-siegel bg-siegel-bg"}`}>
      {props.children}
    </p>
  );
}

/** Aufruf mit Belegt-Zustand und Meldung (Erfolg oder Fehler). */
export function useBusy() {
  const [s, setS] = useState<{ busy: boolean; ok?: string; err?: string }>({ busy: false });
  const run = async <T,>(fn: () => Promise<T>, ok?: (r: T) => string | undefined): Promise<T | undefined> => {
    setS({ busy: true });
    try {
      const r = await fn();
      setS({ busy: false, ok: ok?.(r) });
      return r;
    } catch (e) {
      setS({ busy: false, err: (e as Error).message });
      return undefined;
    }
  };
  return { ...s, run, clear: () => setS({ busy: false }) };
}

export function Status(props: { s: { ok?: string; err?: string }; testId?: string }) {
  if (props.s.err) return <Note kind="fehler" testId={props.testId ? `${props.testId}-fehler` : undefined}>{props.s.err}</Note>;
  if (props.s.ok) return <Note kind="ok" testId={props.testId ? `${props.testId}-ok` : undefined}>{props.s.ok}</Note>;
  return null;
}
