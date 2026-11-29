// Haltung für den nächsten Zug, in Bausteinen: Fahrt und Abstrahlung (Aktionsleiste), Bezugspeilung (Feinjustage;
// gewählt wird durch Antippen einer Marke oder Peilung auf der Karte), Maßnahmen samt Bordgeschütz.
import type { Aspect, Emission, GameState, Orders, Speed } from "../core.ts";
import { ASPECT_NAMES, RULES, allowedSpeeds, bearing, dist, envOf, fmtBearing, gunTargets, hasEquip, kpCost } from "../core.ts";
import { Chip, Segmented } from "./ui.tsx";
import { DepthControl, SubMeasures } from "./fahrt/UBoot.tsx";
import { Waffen } from "./fahrt/Waffen.tsx";
import type { WaffenArt } from "../core.ts";

type SetOrders = (patch: Partial<Orders>) => void;

export function EmissionControl(props: { state: GameState; orders: Orders; set: SetOrders; compact?: boolean }) {
  const { state: s, orders: o, set } = props;
  return (
    <Segmented<Emission>
        label="Abstrahlung"
        compact={props.compact}
        testId="abstrahlung"
        value={o.emission}
        onChange={(v) => set({ emission: v })}
        options={[
          s.ship.ausfall?.art === "radar"
            ? { value: "frei", label: "Frei", hint: "Radar ausgefallen", disabled: true }
            : { value: "frei", label: "Frei", hint: `Radar ${RULES.emission.frei.ownRadar + (s.weather === "ducting" ? RULES.weather.ducting.radarRange : 0)} Hex` },
          { value: "begrenzt", label: "Begrenzt", hint: "Navigation 1 Hex" },
          { value: "still", label: "Still", hint: "nur horchen" },
        ]}
      />
  );
}

export function SpeedEmission(props: { state: GameState; orders: Orders; planned?: Orders; set: SetOrders; compact?: boolean }) {
  const { state: s, orders: o, set } = props;
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  const sub = s.ship.cls === "uboot";
  return (
    <>
      <Segmented<Speed>
        label="Fahrt"
        compact={props.compact}
        testId="fahrt"
        value={o.speed}
        onChange={(v) => set({ speed: v })}
        options={[
          { value: "schleich", label: "Schleich", hint: "1 Hex · leise" },
          { value: "marsch", label: "Marsch", hint: "2 Hex", disabled: !speeds.includes("marsch") },
          { value: "aeusserste", label: "Äußerste", hint: s.weather === "seegang" ? "Seegang!" : "3 Hex · laut", disabled: !speeds.includes("aeusserste") },
        ]}
      />
      {sub && <DepthControl state={s} orders={o} planned={props.planned} set={set} compact={props.compact} />}
      {!sub && <EmissionControl state={s} orders={o} set={set} compact={props.compact} />}
    </>
  );
}

export function RefBearing(props: { orders: Orders; aspect: Aspect | null; set: SetOrders }) {
  const { orders: o, set } = props;
  const turn = (d: number) => set({ refBearing: ((((o.refBearing ?? 0) + d) % 360) + 360) % 360 });
  const aspectText =
    props.aspect && o.refBearing !== null
      ? `Lage zur Peilung ${fmtBearing(o.refBearing)}: ${ASPECT_NAMES[props.aspect]}${props.aspect === "bug" ? ` (Radar ${RULES.aspect.bug})` : props.aspect === "breit" ? ` (Radar +${RULES.aspect.breit})` : ""}.`
      : "Keine Bezugspeilung: Marke oder Peilung auf der Karte antippen.";
  return (
    <div data-testid="bezugspeilung">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">Bezugspeilung (Lage)</div>
      <div className="flex flex-wrap items-center gap-1">
        <span className="min-w-14 font-mono text-lg font-semibold" data-testid="bezug-wert">
          {o.refBearing === null ? "–" : fmtBearing(o.refBearing)}
        </span>
        <button type="button" aria-label="Bezugspeilung 30 Grad nach links" onClick={() => turn(-30)} className="min-h-11 min-w-11 rounded-lg border border-rule bg-card px-2 text-sm">
          −30°
        </button>
        <button type="button" aria-label="Bezugspeilung 30 Grad nach rechts" onClick={() => turn(30)} className="min-h-11 min-w-11 rounded-lg border border-rule bg-card px-2 text-sm">
          +30°
        </button>
        {o.refBearing !== null && (
          <button type="button" onClick={() => set({ refBearing: null })} className="min-h-11 rounded-lg border border-rule bg-card px-3 text-sm">
            keine
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-ink2" data-testid="lage">
        {aspectText} Die Lage ergibt sich aus dem Kurs des Zugs.
      </p>
    </div>
  );
}

/** Kartenzielwahl für eine Waffe (PlayScreen): aktiv, wenn `zielwahl` gesetzt ist. */
export interface WaffenWahl {
  zielwahl?: WaffenArt | null;
  onZielwahl?: (art: WaffenArt | null) => void;
}

export function Measures(props: { state: GameState; orders: Orders; set: SetOrders } & WaffenWahl) {
  const { state: s, orders: o, set } = props;
  if (s.ship.cls === "uboot") return <SubMeasureBlock {...props} />;
  const targets = gunTargets(s, RULES);
  const kpMax = RULES.classes[s.ship.cls].kp;
  const used = kpCost(o, RULES);
  const canAfford = (extra: number) => used + extra <= kpMax;
  return (
    <div className="grid gap-3" data-testid="haltung">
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
            testId="ir"
          />
          {s.ship.ausfall && (
            <Chip
              on={!!o.repair}
              label={`Reparatur (${s.ship.ausfall.art === "radar" ? "Radar" : "Maschine"})`}
              hint={`noch ${s.ship.ausfall.rest} ${s.ship.ausfall.rest === 1 ? "Zug" : "Züge"} Ausfall · ${RULES.ereignisse.ausfall.repairKp} KP, wirkt ab dem nächsten Zug`}
              disabled={!o.repair && !canAfford(RULES.ereignisse.ausfall.repairKp)}
              onClick={() => set({ repair: !o.repair })}
              testId="reparatur"
            />
          )}
          <Chip on={o.darken} label="Abdunkeln" hint={s.night ? `Sicht ${RULES.darken.sicht} (Nacht)` : "wirkt nur nachts"} onClick={() => set({ darken: !o.darken })} testId="abdunkeln" />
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
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">
          Bordgeschütz ({RULES.gun.kp} KP, verrät dich: Sicht +{RULES.gun.sicht})
        </div>
        {targets.length === 0 ? (
          <p className="text-sm text-ink2" data-testid="geschuetz-leer">
            Kein Ziel: Schnellboot oder Fischer erst sichten (Radar oder Ausguck), höchstens {RULES.gun.range} Hex. Handelsschiffe sind kein Ziel.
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
                  onClick={() => set({ gunTarget: on ? null : m.id, waffe: null })}
                  className={`min-h-11 rounded-lg border px-2 text-sm disabled:opacity-40 ${on ? "border-siegel bg-siegel-bg font-semibold" : "border-rule bg-card"}`}
                >
                  {on ? "Feuer: " : ""}
                  {m.label} · {fmtBearing(bearing(s.ship.pos, m.pos))} · {dist(s.ship.pos, m.pos)} Hex
                </button>
              );
            })}
          </div>
        )}
      </div>
      <Waffen state={s} orders={o} set={set} zielwahl={props.zielwahl} onZielwahl={props.onZielwahl} />
    </div>
  );
}

/** Maßnahmen des U-Boots: Batterie, Schnorcheln, Torpedo, dazu Brand und Entmagnetisierung wie beim Schiff. */
function SubMeasureBlock(props: { state: GameState; orders: Orders; set: SetOrders } & WaffenWahl) {
  const { state: s, orders: o, set } = props;
  const kpMax = RULES.classes[s.ship.cls].kp;
  const used = kpCost(o, RULES);
  const canAfford = (extra: number) => used + extra <= kpMax;
  const surfaced = (o.depth ?? s.ship.depth) === "aufgetaucht";
  return (
    <div className="grid gap-3" data-testid="haltung">
      <div className="flex justify-between text-xs font-semibold uppercase tracking-wide text-ink2">
        <span>Maßnahmen</span>
        <span data-testid="kp">
          Kommandopunkte {kpMax - used}/{kpMax}
        </span>
      </div>
      {surfaced && <EmissionControl state={s} orders={o} set={set} />}
      <SubMeasures state={s} orders={o} set={set} />
      <div className="grid grid-cols-2 gap-1">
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
        {s.ship.ausfall && (
          <Chip
            on={!!o.repair}
            label={`Reparatur (${s.ship.ausfall.art === "radar" ? "Radar" : "Maschine"})`}
            hint={`noch ${s.ship.ausfall.rest} ${s.ship.ausfall.rest === 1 ? "Zug" : "Züge"} Ausfall · ${RULES.ereignisse.ausfall.repairKp} KP, wirkt ab dem nächsten Zug`}
            disabled={!o.repair && !canAfford(RULES.ereignisse.ausfall.repairKp)}
            onClick={() => set({ repair: !o.repair })}
            testId="reparatur"
          />
        )}
        {surfaced && <Chip on={o.darken} label="Abdunkeln" hint={s.night ? `Sicht ${RULES.darken.sicht} (Nacht)` : "wirkt nur nachts"} onClick={() => set({ darken: !o.darken })} testId="abdunkeln" />}
      </div>
      <Waffen state={s} orders={o} set={set} />
    </div>
  );
}
