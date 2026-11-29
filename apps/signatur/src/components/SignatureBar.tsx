// Signaturleiste: sechs Balken (1 kaum zu finden … 6 leuchtet) mit Grundwert, aktuellem Wert und Wetteraufschlag;
// darunter, wer diese Signatur nutzt.
import type { Aspect, GameState, Orders, SigKey } from "../core.ts";
import { ASPECT_NAMES, RULES, SIG_KEYS, SIG_NAMES, aspectDelta, clampSig, envOf, signatureParts } from "../core.ts";

const USERS: Record<SigKey, string> = {
  radar: "Küstenradar, Aufklärer, Schnellboot, Radarsuchkopf",
  ir: "Infrarot-Suchkopf",
  akustik: "U-Boot, Minen",
  magnetik: "Minen",
  sicht: "Aufklärer, Schnellboot, Fischer",
  abstrahlung: "Peilstation, Küstenradar",
};

export function SignatureBar(props: { state: GameState; orders: Orders; aspect: Aspect | null }) {
  const parts = signatureParts(props.state.ship, props.orders, envOf(props.state), RULES);
  return (
    <div className="grid gap-1.5" data-testid="signaturleiste">
      {SIG_KEYS.map((k) => {
        const p = parts[k];
        let value = p.value;
        let extra = "";
        if (k === "radar" && props.aspect) {
          const d = aspectDelta(props.aspect, RULES);
          value = clampSig(p.value + d, RULES);
          extra = d ? ` · ${ASPECT_NAMES[props.aspect]} ${d > 0 ? "+" : ""}${d}` : "";
        }
        const tone = value >= 5 ? "bg-siegel" : value >= 4 ? "bg-brass" : value <= 2 ? "bg-moos" : "bg-see";
        const mods = p.mods.map((m) => `${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`).join(", ");
        return (
          <div key={k} className="grid grid-cols-[5.6rem_minmax(0,1fr)_1.6rem] items-center gap-2" data-sig={k} data-value={value}>
            <div className="text-sm font-semibold leading-tight">{SIG_NAMES[k]}</div>
            <div className="min-w-0">
              <div className="flex gap-0.5" aria-hidden="true">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div
                    key={i}
                    className={`h-2.5 flex-1 rounded-sm ${i <= value ? tone : "bg-track"} ${i === p.base ? "outline outline-1 outline-ink2" : ""}`}
                  />
                ))}
              </div>
              <div className="mt-0.5 truncate text-[11px] leading-tight text-ink2">
                Grund {p.base}
                {mods && ` · ${mods}`}
                {p.envMods.map((m) => ` · ${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`).join("")}
                {extra} · {USERS[k]}
              </div>
            </div>
            <div className="text-right font-mono text-base font-semibold" aria-label={`${SIG_NAMES[k]} ${value}`}>
              {value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
