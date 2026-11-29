// Kleine Teile der Laufbahn: Erfahrungsbalken bis zum nächsten Dienstgrad und das Abzeichen des Flottillenadmirals.
import type { Career } from "../../core.ts";
import { fmtXp } from "../../laufbahn.ts";

/** „2 300 / 2 500 bis Leutnant zur See“ mit Balken (Fortschritt innerhalb des Dienstgrads). */
export function Erfahrungsbalken({ career }: { career: Career }) {
  const r = career.rank;
  const next = r.next;
  const share = next ? Math.max(0, Math.min(1, (career.xp - r.xp) / Math.max(1, next.xp - r.xp))) : 1;
  const text = next ? `${fmtXp(career.xp)} / ${fmtXp(next.xp)} bis ${next.name}` : `${fmtXp(career.xp)} Erfahrung – höchster Dienstgrad`;
  return (
    <div className="mt-1" data-testid="erfahrung-balken">
      <div
        className="h-2.5 overflow-hidden rounded-full border border-rule2 bg-track"
        role="progressbar"
        aria-label="Erfahrung bis zum nächsten Dienstgrad"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
      >
        <div className="h-full rounded-full bg-brass" style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
      <p className="mt-0.5 font-mono text-xs text-ink2">{text}</p>
    </div>
  );
}

/** Abzeichen des Flottillenadmirals: Anker im Eichenkranz, Messing. */
export function Abzeichen({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Abzeichen des Flottillenadmirals" data-testid="abzeichen">
      <circle cx="16" cy="16" r="15" fill="var(--sg-card)" stroke="var(--sg-brass)" strokeWidth="2" />
      <path d="M8 24 C5 19 5 13 8 9 M24 24 C27 19 27 13 24 9" fill="none" stroke="var(--sg-moos)" strokeWidth="1.6" strokeLinecap="round" />
      <g fill="none" stroke="var(--sg-messing)" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="16" cy="8.5" r="1.8" />
        <path d="M16 10.3 V24 M12 13.5 H20 M10.5 20 C11.5 23.5 14 24.5 16 24.5 C18 24.5 20.5 23.5 21.5 20" />
      </g>
    </svg>
  );
}
