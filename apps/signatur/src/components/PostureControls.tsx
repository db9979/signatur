// Haltung für den nächsten Zug: Fahrt, Abstrahlung, Bezugspeilung (zeigt die Lage), IR-Unterdrückung, Abdunkeln,
// Entmagnetisierung (vorbereitet, braucht Ausrüstung) und Brandbekämpfung.
import type { Aspect, Emission, GameState, Orders, Speed } from "../core.ts";
import { ASPECT_NAMES, RULES, allowedSpeeds, bearing, fmtBearing, kpCost } from "../core.ts";
import { Chip, Segmented } from "./ui.tsx";

export interface RefOption {
  id: string;
  label: string;
  bearing: number;
}

/** Bezugspunkte: Verdachtsmarken und jüngste Peilungen. */
export function refOptions(s: GameState): RefOption[] {
  const out: RefOption[] = [];
  for (const m of s.marks) {
    if (m.source !== "lagebrief" && m.turn < s.turn - 1) continue;
    const b = bearing(s.ship.pos, m.pos);
    out.push({ id: m.id, label: `${m.label} · ${fmtBearing(b)}`, bearing: b });
  }
  for (const [i, b] of s.bearings.filter((x) => x.turn === s.turn - 1).entries()) {
    out.push({ id: `peil-${i}`, label: `${b.label}-Peilung · ${fmtBearing(b.bearing)}`, bearing: b.bearing });
  }
  return out;
}

export function PostureControls(props: {
  state: GameState;
  orders: Orders;
  aspect: Aspect | null;
  onChange: (o: Orders) => void;
}) {
  const { state: s, orders: o, onChange } = props;
  const speeds = allowedSpeeds(s.ship, RULES);
  const kpMax = RULES.classes[s.ship.cls].kp;
  const used = kpCost(o, RULES);
  const set = (patch: Partial<Orders>) => onChange({ ...o, ...patch });
  const canAfford = (extra: number) => used + extra <= kpMax;
  const refs = refOptions(s);
  const aspectText =
    props.aspect && o.refBearing !== null
      ? `Lage zur Peilung ${fmtBearing(o.refBearing)}: ${ASPECT_NAMES[props.aspect]}${props.aspect === "bug" ? ` (Radar ${RULES.aspect.bug})` : props.aspect === "breit" ? ` (Radar +${RULES.aspect.breit})` : ""}`
      : "Keine Bezugspeilung gewählt.";

  return (
    <div className="grid gap-3" data-testid="haltung">
      <Segmented<Speed>
        label="Fahrt"
        value={o.speed}
        onChange={(v) => set({ speed: v })}
        options={[
          { value: "schleich", label: "Schleich", hint: "1 Hex · leise" },
          { value: "marsch", label: "Marsch", hint: "2 Hex", disabled: !speeds.includes("marsch") },
          { value: "aeusserste", label: "Äußerste", hint: "3 Hex · laut", disabled: !speeds.includes("aeusserste") },
        ]}
      />
      <Segmented<Emission>
        label="Abstrahlung"
        value={o.emission}
        onChange={(v) => set({ emission: v })}
        options={[
          { value: "frei", label: "Frei", hint: "Radar 4 Hex" },
          { value: "begrenzt", label: "Begrenzt", hint: "Navigation 1 Hex" },
          { value: "still", label: "Still", hint: "nur horchen" },
        ]}
      />
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Bezugspeilung (Lage)</div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => set({ refBearing: null })}
            className={`min-h-9 rounded-lg border px-2 text-sm ${o.refBearing === null ? "border-accent bg-accent text-on-accent" : "border-rule bg-card"}`}
          >
            keine
          </button>
          {refs.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => set({ refBearing: r.bearing })}
              className={`min-h-9 rounded-lg border px-2 text-sm ${o.refBearing !== null && Math.abs(o.refBearing - r.bearing) < 0.5 ? "border-accent bg-accent text-on-accent" : "border-rule bg-card"}`}
            >
              {r.label}
            </button>
          ))}
          <button
            type="button"
            aria-label="Bezugspeilung 30 Grad nach links"
            onClick={() => set({ refBearing: (((o.refBearing ?? 0) - 30) % 360 + 360) % 360 })}
            className="min-h-9 min-w-9 rounded-lg border border-rule bg-card px-2 text-sm"
          >
            −30°
          </button>
          <button
            type="button"
            aria-label="Bezugspeilung 30 Grad nach rechts"
            onClick={() => set({ refBearing: ((o.refBearing ?? 0) + 30) % 360 })}
            className="min-h-9 min-w-9 rounded-lg border border-rule bg-card px-2 text-sm"
          >
            +30°
          </button>
        </div>
        <p className="mt-1 text-sm text-ink2" data-testid="lage">
          {aspectText} Die Lage ergibt sich aus dem Kurs des Zugs.
        </p>
      </div>
      <div>
        <div className="mb-1 flex justify-between text-xs font-semibold uppercase tracking-wide text-ink2">
          <span>Maßnahmen</span>
          <span data-testid="kp">
            Kommandopunkte {kpMax - used}/{kpMax}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          <Chip
            on={o.irSuppression}
            label="IR-Unterdrückung"
            hint={`IR ${RULES.irSuppression.ir} · ${RULES.irSuppression.kp} KP`}
            disabled={!o.irSuppression && !canAfford(RULES.irSuppression.kp)}
            onClick={() => set({ irSuppression: !o.irSuppression })}
          />
          <Chip
            on={o.darken}
            label="Abdunkeln"
            hint={s.night ? `Sicht ${RULES.darken.sicht} (Nacht)` : "wirkt nur nachts"}
            onClick={() => set({ darken: !o.darken })}
          />
          <Chip
            on={o.fightFire}
            label="Brand bekämpfen"
            hint={s.ship.fire ? `${RULES.fire.fightKp} KP` : "kein Feuer"}
            disabled={!s.ship.fire || (!o.fightFire && !canAfford(RULES.fire.fightKp))}
            onClick={() => set({ fightFire: !o.fightFire })}
            testId="brand"
          />
          <Chip on={false} label="Entmagnetisierung" hint="braucht Ausrüstung (später)" disabled onClick={() => undefined} />
        </div>
      </div>
    </div>
  );
}
