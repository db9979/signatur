// Haltung für den nächsten Zug: Fahrt, Abstrahlung, Bezugspeilung (zeigt die Lage), IR-Unterdrückung, Abdunkeln,
// Brandbekämpfung und die Maßnahmen aus der Ausrüstung (Entmagnetisierung, Störsender, Hubschrauber, Bordgeschütz).
import type { Aspect, Emission, GameState, Orders, Speed } from "../core.ts";
import { ASPECT_NAMES, RULES, allowedSpeeds, bearing, dist, envOf, fmtBearing, gunTargets, hasEquip, kpCost } from "../core.ts";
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
    if (m.kind === "minenfeld" || (m.source !== "lagebrief" && m.source !== "heli" && m.turn < s.turn - 1)) continue;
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
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  const targets = gunTargets(s, RULES);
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
          {
            value: "aeusserste",
            label: "Äußerste",
            hint: s.weather === "seegang" ? "Seegang!" : "3 Hex · laut",
            disabled: !speeds.includes("aeusserste"),
          },
        ]}
      />
      <Segmented<Emission>
        label="Abstrahlung"
        value={o.emission}
        onChange={(v) => set({ emission: v })}
        options={[
          { value: "frei", label: "Frei", hint: `Radar ${RULES.emission.frei.ownRadar + (s.weather === "ducting" ? RULES.weather.ducting.radarRange : 0)} Hex` },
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
          <Chip
            on={o.degauss}
            label="Entmagnetisierung"
            hint={hasEquip(s.ship, "entmag") ? `Magnetik ${RULES.degauss.magnetik} · ${RULES.degauss.kp} KP` : "braucht die Anlage"}
            disabled={!hasEquip(s.ship, "entmag") || (!o.degauss && !canAfford(RULES.degauss.kp))}
            onClick={() => set({ degauss: !o.degauss })}
            testId="entmagnetisierung"
          />
          {hasEquip(s.ship, "stoer") && (
            <Chip
              on={o.jam}
              label="Stören"
              hint={`Kette −1 gegen Radar · Abstrahlung ${RULES.equipment.jam.abstrahlung} · ${RULES.equipment.jam.kp} KP`}
              disabled={!o.jam && !canAfford(RULES.equipment.jam.kp)}
              onClick={() => set({ jam: !o.jam })}
              testId="stoeren"
            />
          )}
          {hasEquip(s.ship, "heli") && (
            <Chip
              on={o.heli}
              label="Hubschrauber starten"
              hint={s.ship.heliUsed ? "schon eingesetzt" : `Aufklärung ${RULES.equipment.heli.range} Hex · Radar +1, Sicht +1`}
              disabled={s.ship.heliUsed}
              onClick={() => set({ heli: !o.heli })}
              testId="hubschrauber"
            />
          )}
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Bordgeschütz ({RULES.gun.kp} KP, verrät dich: Sicht +{RULES.gun.sicht})</div>
        {targets.length === 0 ? (
          <p className="text-sm text-ink2" data-testid="geschuetz-leer">
            Kein Ziel: Schnellboot oder Fischer erst sichten (Radar oder Ausguck), höchstens {RULES.gun.range} Hex.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1" data-testid="geschuetz">
            {targets.map((m) => {
              const on = o.gunTarget === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && !canAfford(RULES.gun.kp)}
                  onClick={() => set({ gunTarget: on ? null : m.id })}
                  className={`min-h-9 rounded-lg border px-2 text-sm disabled:opacity-40 ${on ? "border-siegel bg-siegel-bg font-semibold" : "border-rule bg-card"}`}
                >
                  {on ? "Feuer: " : ""}
                  {m.label} · {fmtBearing(bearing(s.ship.pos, m.pos))} · {dist(s.ship.pos, m.pos)} Hex
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
