// Signaturleiste: sechs Balken (1 kaum zu finden … 6 leuchtet) mit Grundwert, aktuellem Wert und Aufschlägen;
// darunter umbrechend (nie abgeschnitten), was den Wert ändert und wer diese Signatur nutzt. 0 = nicht erfassbar
// (getauchtes U-Boot: Radar, Sicht, IR, Abstrahlung).
import type { Aspect, GameState, Orders, SigKey } from "../core.ts";
import { ASPECT_NAMES, RULES, SIG_KEYS, SIG_NAMES, aspectDelta, clampSig, envOf, signatureParts } from "../core.ts";

const SUB_USERS: Record<SigKey, string> = {
  radar: "Küstenradar, Aufklärer, Satellit (nur Mast oder aufgetaucht)",
  ir: "Infrarot (nur aufgetaucht oder Schnorchel)",
  akustik: "Sonar, Horchkette, Sonarbojen, Tauchsonar, Minen",
  magnetik: "MAD des Aufklärers, Minen",
  sicht: "Ausguck, Aufklärer, Satellit",
  abstrahlung: "Peilstation, Funkpeilung (aufgetaucht mit Radar)",
};

const USERS: Record<SigKey, string> = {
  radar: "Küstenradar, Aufklärer, Schnellboot, Radarsuchkopf",
  ir: "Infrarot-Suchkopf",
  akustik: "U-Boot, Minen",
  magnetik: "Minen",
  sicht: "Aufklärer, Schnellboot, Fischer",
  abstrahlung: "Peilstation, Küstenradar",
};

export function tone(value: number): string {
  return value >= 5 ? "bg-siegel" : value >= 4 ? "bg-brass" : value <= 2 ? "bg-moos" : "bg-see";
}

export function sigValues(s: GameState, o: Orders, aspect: Aspect | null): Record<SigKey, number> {
  const parts = signatureParts(s.ship, o, envOf(s), RULES);
  const out = {} as Record<SigKey, number>;
  for (const k of SIG_KEYS) out[k] = parts[k].base <= 0 || parts[k].value <= 0 ? 0 : k === "radar" && aspect ? clampSig(parts[k].value + aspectDelta(aspect, RULES), RULES) : parts[k].value;
  return out;
}

export function SignatureBar(props: { state: GameState; orders: Orders; aspect: Aspect | null }) {
  const parts = signatureParts(props.state.ship, props.orders, envOf(props.state), RULES);
  const users = props.state.ship.cls === "uboot" ? SUB_USERS : USERS;
  return (
    <div className="grid gap-2" data-testid="signaturleiste">
      {SIG_KEYS.map((k) => {
        const p = parts[k];
        let value = p.value;
        const mods = p.mods.map((m) => `${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`);
        const env = p.envMods.map((m) => `${m.label} ${m.delta > 0 ? "+" : ""}${m.delta}`);
        const none = p.base <= 0 || value <= 0;
        if (k === "radar" && props.aspect && !none) {
          const d = aspectDelta(props.aspect, RULES);
          value = clampSig(p.value + d, RULES);
          if (d) mods.push(`${ASPECT_NAMES[props.aspect]} ${d > 0 ? "+" : ""}${d}`);
        }
        return (
          <div key={k} data-sig={k} data-value={none ? 0 : value}>
            <div className="grid grid-cols-[6.2rem_minmax(0,1fr)_1.4rem] items-center gap-2">
              <div className="text-sm font-semibold leading-tight">{SIG_NAMES[k]}</div>
              {none ? (
                <div className="rounded-sm border border-dashed border-moos px-1 text-center text-[11px] font-semibold leading-3 text-moos" data-testid="nicht-erfassbar">
                  nicht erfassbar
                </div>
              ) : (
                <div className="flex gap-0.5" aria-hidden="true">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className={`h-3 flex-1 rounded-sm ${i <= value ? tone(value) : "bg-track"} ${i === p.base ? "outline outline-1 outline-ink2" : ""}`} />
                  ))}
                </div>
              )}
              <div className="text-right font-mono text-base font-semibold" aria-label={`${SIG_NAMES[k]} ${none ? "nicht erfassbar" : value}`}>
                {none ? "–" : value}
              </div>
            </div>
            <div className="mt-0.5 text-xs leading-snug text-ink2">
              {none ? "in dieser Tiefe kein Ziel für diesen Sensor" : `Grund ${p.base}`}
              {none ? "" : [...mods, ...env].map((m) => ` · ${m}`).join("")}
              <span className="block text-[11px] opacity-80">genutzt von: {users[k]}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Kleine Leiste für die Aktionsleiste: sechs Säulen mit Kürzel. */
export function MiniSignature(props: { values: Record<SigKey, number> }) {
  const short: Record<SigKey, string> = { radar: "R", ir: "IR", akustik: "A", magnetik: "M", sicht: "S", abstrahlung: "E" };
  return (
    <span className="flex items-end gap-1" aria-label={SIG_KEYS.map((k) => `${SIG_NAMES[k]} ${props.values[k] === 0 ? "nicht erfassbar" : props.values[k]}`).join(", ")} data-testid="mini-signatur">
      {SIG_KEYS.map((k) => (
        <span key={k} className="flex flex-col items-center" aria-hidden="true">
          <span className={`flex h-4 w-2.5 flex-col-reverse overflow-hidden rounded-sm ${props.values[k] === 0 ? "border border-dashed border-moos" : "bg-track"}`}>
            <span className={tone(props.values[k])} style={{ height: `${(props.values[k] / 6) * 100}%` }} />
          </span>
          <span className="text-[9px] leading-none text-ink2">{short[k]}</span>
        </span>
      ))}
    </span>
  );
}
