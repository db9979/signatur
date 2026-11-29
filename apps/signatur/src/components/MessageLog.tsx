// Lagemeldungen: der letzte Zug oben und deutlich, ältere im aufklappbaren Logbuch.
import type { Message } from "../core.ts";

const LOOK: Record<Message["level"], string> = {
  info: "border-rule bg-card",
  vorsicht: "border-brass bg-card",
  gefahr: "border-siegel bg-siegel-bg",
};

function Line({ m }: { m: Message }) {
  return (
    <li className={`rounded-lg border-l-4 border px-2 py-1 text-sm ${LOOK[m.level]}`} data-level={m.level}>
      {m.text}
    </li>
  );
}

export function MessageLog(props: { messages: Message[]; turn: number }) {
  const lastTurn = Math.max(0, ...props.messages.map((m) => m.turn));
  const latest = props.messages.filter((m) => m.turn === lastTurn);
  const older = props.messages.filter((m) => m.turn !== lastTurn).reverse();
  return (
    <div data-testid="meldungen" aria-live="polite">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">
        Meldungen {lastTurn > 0 ? `nach Zug ${lastTurn}` : "vor dem Auslaufen"}
      </div>
      <ul className="grid gap-1">
        {latest.map((m, i) => (
          <Line key={i} m={m} />
        ))}
      </ul>
      {older.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-sm text-see">Logbuch ({older.length})</summary>
          <ul className="mt-1 grid gap-1">
            {older.map((m, i) => (
              <li key={i} className="text-xs text-ink2">
                <span className="font-mono">Z{m.turn}</span> {m.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
