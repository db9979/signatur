// Eingabefeld und Meldungszeile für Konto- und Admin-Formulare. Ein Fehler steht am Feld selbst (aria-invalid,
// aria-describedby verweist auf Hinweis und Fehler).
import { useId, useState, type ReactNode, type Ref } from "react";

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
  error?: string | null;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const hintId = props.hint && !props.error ? `${id}-hinweis` : undefined; // bei einem Fehler sagt die Meldung es genauer
  const errId = props.error ? `${id}-fehler` : undefined;
  const described = [errId, hintId].filter(Boolean).join(" ") || undefined;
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
        ref={props.inputRef}
        aria-invalid={props.error ? true : undefined}
        aria-describedby={described}
        className={`min-h-11 min-w-0 rounded-lg border bg-card px-3 text-base ${props.error ? "border-siegel ring-1 ring-siegel" : "border-rule"}`}
      />
      {props.error && (
        <span id={errId} className="text-xs font-semibold text-siegel" data-testid={props.testId ? `${props.testId}-fehler` : undefined}>
          {props.error}
        </span>
      )}
      {hintId && (
        <span id={hintId} className="text-xs text-ink2">
          {props.hint}
        </span>
      )}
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
