// Einführung: geführte erste Fahrt (fester Startwert, Leicht) in sieben Schritten – Ziel, Signatur, Haltung, erster
// Zug, Kette, Warnungen, Nachbesprechung. Überspringbar, im Menü erneut startbar.
import { useEffect, useState } from "react";
import type { Orders } from "../core.ts";
export { INTRO_EQUIP, INTRO_SEED } from "../szenen.ts";

export interface IntroStep {
  title: string;
  text: string;
  target: string; // data-testid des hervorgehobenen Bereichs
  place: "top" | "bottom";
  sheet: boolean; // Blatt mit den Details offen
  waitTurn?: boolean; // weiter erst nach dem nächsten Zug
  requires?: (o: Orders) => boolean; // weiter erst, wenn das eingestellt ist
  todo?: string; // was noch fehlt
}

export const INTRO_STEPS: IntroStep[] = [
  {
    title: "Deine erste Fahrt",
    text: "Bring die Korvette in 12 Zügen durch den Sund zum Ausgang im Norden – ohne gefunden zu werden. Zeichen mit „?“ sind vermutete Bedrohungen; Antippen und „i“ zeigt, was sie können (Knopf „Legende“ auf der Karte).",
    target: "karte",
    place: "bottom",
    sheet: false,
  },
  {
    title: "Signatur",
    text: "Jeder Sensor sucht eine deiner sechs Signaturen: Radar, Infrarot, Akustik, Magnetik, Sicht, Abstrahlung. Je kürzer der Balken, desto schwerer wirst du gefunden.",
    target: "signaturleiste",
    place: "top",
    sheet: true,
  },
  {
    title: "Haltung",
    text: "Stell die Abstrahlung auf „Still“ und die Fahrt auf „Schleich“. Sieh zu, wie Signatur und Risiko fallen. Schnell ist laut, Radar an ist sichtbar – Radar aus macht dich blind.",
    target: "risiko",
    place: "top",
    sheet: true,
    requires: (o) => o.emission === "still" && o.speed === "schleich",
    todo: "Erst „Still“ und „Schleich“ wählen …",
  },
  {
    title: "Erster Zug",
    text: "Tippe ein umrandetes Feld Richtung Norden an und dann „Zug ausführen“. Eine Marke antippen richtet die Bezugspeilung auf sie aus.",
    target: "karte",
    place: "top",
    sheet: false,
    waitTurn: true,
  },
  {
    title: "Die Kette",
    text: "Der Gegner (die Küste) braucht fünf Glieder: Erfassen → Verfolgen → Melden → Zuweisen → Wirkung. Die Punkte zeigen, was du darüber weißt – nur aus Peilungen und abgefangenen Meldungen. Nach jedem Zug blendet ein Hinweis ein, was sich geändert hat und warum.",
    target: "kette",
    place: "top",
    sheet: false,
  },
  {
    title: "Warnungen",
    text: "Gelb heißt Vorsicht, Rot Gefahr, blinkend Anflug. Antippen zeigt „Was hilft jetzt?“ – ein Tipp wählt das Gegenmittel vor, etwa Bug zum Radar oder still werden.",
    target: "warnungen",
    place: "top",
    sheet: false,
  },
  {
    title: "Nachbesprechung",
    text: "Nach der Fahrt zeigt die Nachbesprechung, wie der Gegner dich Zug für Zug gesehen hat und welche Signatur dich verraten hat. Jetzt bist du dran – gute Fahrt!",
    target: "aktionsleiste",
    place: "top",
    sheet: false,
  },
];

export function IntroCoach(p: { step: number; onNext: () => void; onSkip: () => void; desktop: boolean; hasWarnings: boolean; orders: Orders }) {
  const st = INTRO_STEPS[p.step];
  // Am Handy steht die wichtigste Warnung im Lageband (testid „kette“), die volle Liste erst nach Antippen
  const hasWarnings = p.hasWarnings || (typeof document !== "undefined" && !!document.querySelector('[data-testid="warnung-kurz"]'));
  const target = st
    ? p.desktop && st.target === "aktionsleiste"
      ? "zug-ausfuehren"
      : st.target === "warnungen" && (!hasWarnings || !p.desktop)
        ? "kette"
        : st.target
    : "";
  useEffect(() => {
    if (!target) return;
    const id = requestAnimationFrame(() => {
      const el = document.querySelector(`[data-testid="${target}"]`);
      el?.classList.add("sg-coach");
    });
    return () => {
      cancelAnimationFrame(id);
      document.querySelectorAll(".sg-coach").forEach((e) => e.classList.remove("sg-coach"));
    };
  }, [target, p.step]);
  // Neben dem erklärten Element: am PC daneben (links oder rechts davon), am Handy als Leiste über der Aktionsleiste
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!target) return;
    const id = window.setTimeout(() => setRect(document.querySelector(`[data-testid="${target}"]`)?.getBoundingClientRect() ?? null), 60);
    return () => window.clearTimeout(id);
  }, [target, p.step]);
  if (!st) return null;
  const last = p.step === INTRO_STEPS.length - 1;
  const ready = !st.requires || st.requires(p.orders);
  // PC: über der Spalte, die gerade nicht gemeint ist (links die Lage, rechts die Befehle)
  const W = 380;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const pos = p.desktop
    ? rect && rect.width < vw * 0.6
      ? rect.left > W + 32
        ? { left: Math.max(16, rect.left - W - 16), top: Math.max(72, Math.min(rect.top, window.innerHeight - 320)), width: W }
        : { left: Math.min(vw - W - 16, rect.right + 16), top: Math.max(72, Math.min(rect.top, window.innerHeight - 320)), width: W }
      : target === "kette" || target === "warnungen"
        ? { right: 16, top: 72, width: W }
        : { left: 16, top: 72, width: W }
    : { left: 8, right: 8, bottom: "calc(var(--sg-bar-h, 170px) + 6px)" };
  return (
    <div className="fixed z-[45] rounded-xl border-2 border-messing bg-card p-3 shadow-xl" style={pos} role="dialog" aria-label={`Einführung: ${st.title}`} data-testid="einfuehrung">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold">{st.title}</h2>
        <span className="font-mono text-xs text-ink2" data-testid="einfuehrung-schritt">
          {p.step + 1}/{INTRO_STEPS.length}
        </span>
      </div>
      <p className="mt-1 text-sm leading-snug">
        {st.text}
        {st.target === "warnungen" && !hasWarnings ? " Gerade ist es ruhig – die erste Warnung erscheint hier, sobald ein Sensor dich bemerkt." : ""}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" onClick={p.onSkip} className="min-h-11 rounded-lg px-2 text-sm text-ink2 underline" data-testid="einfuehrung-ende">
          {last ? "Schließen" : "Überspringen"}
        </button>
        {!ready ? (
          <span className="text-sm font-semibold text-messing" data-testid="einfuehrung-todo">
            {st.todo}
          </span>
        ) : st.waitTurn ? (
          <span className="text-sm font-semibold text-messing">Ziel wählen, dann Zug ausführen …</span>
        ) : (
          <button type="button" onClick={p.onNext} className="min-h-11 rounded-lg border border-accent bg-accent px-4 font-semibold text-on-accent" data-testid="einfuehrung-weiter">
            {last ? "Los geht’s" : "Weiter"}
          </button>
        )}
      </div>
    </div>
  );
}
