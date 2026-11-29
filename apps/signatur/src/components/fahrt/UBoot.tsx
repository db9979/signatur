// Bedienung des eigenen U-Boots: Tiefenwahl (gesperrt, wo „Tief“ nicht erlaubt ist; Kosten in Hex), Batterie mit
// Vorschau nach dem Zug, Schnorcheln, eigener Torpedo (verrät dich), Geräuschtäuschkörper, Sprungschicht.
import type { Depth, GameState, Orders } from "../../core.ts";
import { DEPTH_NAMES, RULES, batteryAfter, bearing, depthAllowedAt, dist, fmtBearing, kpCost, orderDepth, subTorpedoTargets } from "../../core.ts";
import { Chip, Segmented } from "../ui.tsx";

type SetOrders = (patch: Partial<Orders>) => void;

const DEPTHS: Depth[] = ["aufgetaucht", "sehrohr", "tief"];
const SHORT: Record<Depth, string> = { aufgetaucht: "Auf", sehrohr: "Sehrohr", tief: "Tief" };

/** Hex, die der Tiefenwechsel kostet. */
export function depthCost(s: GameState, d: Depth): number {
  const from = s.ship.depth ?? "sehrohr";
  return Math.abs(DEPTHS.indexOf(from) - DEPTHS.indexOf(d)) * RULES.sub.depthCost;
}

/** Ist eine Tiefe hier wählbar? „Tief“ nur über Tiefwasser und Engstelle (bleiben geht immer). */
export function depthOk(s: GameState, d: Depth): boolean {
  return d === (s.ship.depth ?? "sehrohr") || depthAllowedAt(s.map, s.ship.pos, d);
}

/** Befehle des U-Boots in sich stimmig machen: getaucht immer still, Schnorcheln nur auf Sehrohrtiefe. */
export function normalizeSub(s: GameState, o: Orders): Orders {
  if (s.ship.cls !== "uboot") return o;
  const depth = o.depth && depthOk(s, o.depth) ? o.depth : (s.ship.depth ?? "sehrohr");
  const up = depth === "aufgetaucht";
  return {
    ...o,
    depth,
    emission: up ? o.emission : "still",
    snorkel: depth === "sehrohr" ? !!o.snorkel : false,
    irSuppression: up ? o.irSuppression : false,
    darken: up ? o.darken : false,
    jam: false,
    heli: false,
    gunTarget: null,
    waffe: o.waffe?.art === "mine" ? o.waffe : null,
  };
}

export function DepthControl(p: { state: GameState; orders: Orders; planned?: Orders; set: SetOrders; compact?: boolean }) {
  const s = p.state;
  const cur = s.ship.depth ?? "sehrohr";
  const after = batteryAfter(s.ship, p.planned ?? p.orders, RULES);
  return (
    <Segmented<Depth>
      label={`Tiefe · Bat. ${s.ship.battery ?? 0}→${Math.max(0, after)}${after < 0 ? "!" : ""}`}
      compact={p.compact}
      testId="tiefe"
      value={orderDepth(s.ship, p.orders)}
      onChange={(d) => p.set({ depth: d, ...(d !== "sehrohr" ? { snorkel: false } : {}) })}
      options={DEPTHS.map((d) => {
        const c = depthCost(s, d);
        const ok = depthOk(s, d);
        return {
          value: d,
          label: p.compact ? SHORT[d] : DEPTH_NAMES[d],
          hint: !ok ? "zu flach" : d === cur ? "bleiben" : `−${c} Hex`,
          disabled: !ok,
        };
      })}
    />
  );
}

export function BatteryGauge(p: { state: GameState; orders: Orders; compact?: boolean }) {
  const sh = p.state.ship;
  const max = sh.batteryMax ?? RULES.sub.battery;
  const now = sh.battery ?? max;
  const after = batteryAfter(sh, p.orders, RULES);
  const low = after <= 6; // Warnung ab 6 (Prüfung 0.5, A5)
  const empty = after < 0;
  return (
    <div data-testid="batterie" data-wert={now} data-danach={after}>
      <div className={`${p.compact ? "text-xs" : "text-xs"} flex justify-between font-semibold uppercase tracking-wide text-ink2`}>
        <span>Batterie</span>
        <span className={`font-mono normal-case ${empty ? "text-siegel" : low ? "text-warn" : ""}`}>
          {now} → {Math.max(0, after)}/{max}
          {after > now ? " lädt" : ""}
        </span>
      </div>
      <div className="relative mt-0.5 h-2.5 overflow-hidden rounded-sm bg-track" aria-hidden="true">
        <div className="absolute inset-y-0 left-0 bg-see/40" style={{ width: `${(now / max) * 100}%` }} />
        <div className={`absolute inset-y-0 left-0 ${empty ? "bg-siegel" : low ? "bg-brass" : "bg-moos"}`} style={{ width: `${(Math.max(0, after) / max) * 100}%` }} />
      </div>
      {empty && <p className="mt-0.5 text-xs text-siegel">Batterie reicht nicht: auftauchen oder schnorcheln.</p>}
    </div>
  );
}

export function SubMeasures(p: { state: GameState; orders: Orders; set: SetOrders }) {
  const { state: s, orders: o, set } = p;
  const kpMax = RULES.classes[s.ship.cls].kp;
  const used = kpCost(o, RULES);
  const canAfford = (extra: number) => used + extra <= kpMax;
  const depth = orderDepth(s.ship, o);
  const targets = subTorpedoTargets(s, RULES);
  const torps = s.ship.torpedoes ?? 0;
  const T = RULES.sub.torpedo;
  return (
    <div className="grid gap-3" data-testid="uboot-massnahmen">
      <BatteryGauge state={s} orders={o} />
      <div className="grid grid-cols-2 gap-1">
        <Chip
          on={!!o.snorkel}
          label="Schnorcheln"
          hint={depth !== "sehrohr" ? "nur auf Sehrohrtiefe" : `lädt ${RULES.sub.charge} · Akustik +${RULES.sub.snorkel.akustik} · ${RULES.sub.snorkel.kp} KP`}
          disabled={depth !== "sehrohr" || (!o.snorkel && !canAfford(RULES.sub.snorkel.kp))}
          onClick={() => set({ snorkel: !o.snorkel })}
          testId="schnorcheln"
        />
        <div className="rounded-lg border border-rule px-3 py-1 text-sm leading-tight" data-testid="gtk">
          <span className="block font-semibold">Geräuschtäuschkörper: {s.ship.noiseDecoys ?? 0}</span>
          <span className="block text-xs text-ink2">automatisch, +{Math.round(RULES.sub.evade.gtk * 100)} % je Torpedoangriff</span>
        </div>
      </div>
      <p className="rounded-lg bg-inset px-2 py-1 text-xs" data-testid="sprungschicht">
        {s.layer
          ? `Sprungschicht vorhanden: „Tief“ liegt darunter – Überwasser-Sonar hört dich schlechter (Akustik ${RULES.sub.layerAkustik}). Ein Wechsel durch die Schicht hilft gegen Torpedos (+${Math.round(RULES.sub.evade.layer * 100)} %).`
          : "Keine Sprungschicht: das Wasser ist gut durchmischt."}{" "}
        Ausweichen bei Äußerster Fahrt nur getaucht ({Math.round(RULES.sub.evade.aeusserste * 100)} %).
      </p>
      <div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink2">
          Torpedo ({T.kp} KP, noch {torps}) – verrät dich: Akustik +{T.akustik}, die Küste kennt deinen Ort
        </div>
        {targets.length === 0 || torps <= 0 ? (
          <p className="text-sm text-ink2" data-testid="torpedo-leer">
            {torps <= 0 ? "Keine Torpedos mehr." : `Kein Ziel: ein Überwasserschiff erst orten (Sonar, Sehrohr, Radar), höchstens ${T.range} Hex.`}
          </p>
        ) : (
          <div className="flex flex-wrap gap-1" data-testid="torpedo-ziele">
            {targets.map((m) => {
              const on = o.torpedoTarget === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && !canAfford(T.kp)}
                  onClick={() => set({ torpedoTarget: on ? null : m.id, waffe: null })}
                  className={`min-h-11 rounded-lg border px-2 text-sm disabled:opacity-40 ${on ? "border-siegel bg-siegel-bg font-semibold" : "border-rule bg-card"}`}
                  data-testid="torpedo-ziel"
                >
                  {on ? "Feuer: " : ""}
                  {m.label} · {fmtBearing(bearing(s.ship.pos, m.pos))} · {dist(s.ship.pos, m.pos)} Hex
                </button>
              );
            })}
          </div>
        )}
        {o.torpedoTarget && (
          <p role="alert" className="mt-1 rounded-lg border border-siegel bg-siegel-bg px-2 py-1 text-xs" data-testid="torpedo-warnung">
            Achtung: Der Abschuss ist laut. Nach dem Schuss kennt die Küste deinen Ort (Kette mindestens 2, mit Schütze 3) – danach tauchen und absetzen.
          </p>
        )}
      </div>
    </div>
  );
}
