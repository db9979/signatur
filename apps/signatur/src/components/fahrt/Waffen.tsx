// Waffen im Reiter „Maßnahmen“ (Handy) bzw. in der Befehlsspalte (PC), REGELN 21: Luftabwehr, Seezielflugkörper,
// U-Jagd, Minen legen. Je Waffe Vorrat, Kosten und Folgen („verrät dich: IR +2, Sicht +2 · Kette Küste +2“), Ziele aus
// eigenen Ortungen als Knöpfe – oder „Auf der Karte wählen“, dann die Marke antippen. Eine Waffe je Zug.
import type { GameState, Mark, Orders, WaffenArt } from "../../core.ts";
import { RULES, bearing, dist, fmtBearing, kpCost, terrain, waffenAn, waffenVorschau, waffenZiele } from "../../core.ts";
import { waffenPatch } from "../../lage/hilfe.ts";

type SetOrders = (patch: Partial<Orders>) => void;

const LEER: Record<WaffenArt, string> = {
  fla: `Kein Ziel: Seefernaufklärer oder U-Jagd-Hubschrauber erst selbst orten (Radar, Ausguck, Hubschrauber), höchstens ${RULES.waffen.fla.range} Hex.`,
  seeziel: `Kein Ziel: Schnellboot, Zerstörer, U-Jagd-Fregatte oder Geleitzug erst selbst orten, höchstens ${RULES.waffen.seeziel.range} Hex.`,
  ujagd: `Kein Ziel: ein U-Boot erst orten (Schleppsonar bei Schleichfahrt oder Bordhubschrauber), höchstens ${RULES.waffen.ujagd.range} Hex.`,
  mine: "Minen nur in Flachwasser oder Engstelle.",
};

const WIRKUNG: Record<WaffenArt, string> = {
  fla: "holt ihn herunter – trug er deine Spur, ist die Meldung gebrochen",
  seeziel: "schaltet das Ziel aus – war es der Schütze mit Feuerlösung, ist Zuweisen gebrochen",
  ujagd: "versenkt das U-Boot – seine Kette erlischt",
  mine: `trifft das erste Schiff auf diesem Feld mit ${Math.round(RULES.waffen.minen.hit * 100)} %`,
};

export { waffenPatch } from "../../lage/hilfe.ts";

export function Waffen(p: { state: GameState; orders: Orders; set: SetOrders; zielwahl?: WaffenArt | null; onZielwahl?: (art: WaffenArt | null) => void }) {
  const { state: s, orders: o, set } = p;
  const arts = waffenAn(s.ship, RULES);
  if (!arts.length) return null;
  const kpMax = RULES.classes[s.ship.cls].kp;
  const used = kpCost({ ...o, waffe: null }, RULES);
  const sel = o.waffe ?? null;
  const pick = (art: WaffenArt, m: Mark | null) => (sel?.art === art && (sel.ziel ?? null) === (m?.id ?? null) ? set({ waffe: null }) : set(waffenPatch(art, m?.id ?? null)));
  const v = sel ? waffenVorschau(s, sel.art, sel.ziel ?? null, RULES) : null;
  return (
    <div className="grid gap-2" data-testid="waffen">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink2">Waffen – eine je Zug, Feuern ist laut</div>
      {arts.map((art) => {
        const pv = waffenVorschau(s, art, null, RULES);
        const afford = used + pv.kp <= kpMax || sel?.art === art;
        const ziele = art === "mine" ? [] : waffenZiele(s, art, RULES);
        const mineOk = art === "mine" && ["flach", "eng"].includes(terrain(s.map, s.ship.pos)) && !(s.eigeneMinen ?? []).some((m) => m.scharf && m.pos.c === s.ship.pos.c && m.pos.r === s.ship.pos.r);
        const empty = pv.vorrat <= 0;
        return (
          <div key={art} className={`rounded-lg border px-2 py-1.5 ${sel?.art === art ? "border-siegel bg-siegel-bg" : "border-rule"}`} data-testid={`waffe-${art}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <span className="font-semibold">{pv.name}</span>
              <span className="font-mono text-xs text-ink2" data-testid={`waffe-${art}-vorrat`}>
                {art === "fla" ? "Fla-FK" : "Vorrat"} {pv.vorrat} · {pv.kp} KP{art === "fla" ? ` · ${RULES.waffen.fla.missiles} je Schuss` : ""}
              </span>
            </div>
            <p className="text-xs text-ink2">{WIRKUNG[art]}.</p>
            <p className="text-xs font-semibold text-siegel" data-testid={`waffe-${art}-folgen`}>
              {pv.text}
              {art === "fla" || art === "seeziel" ? ` (bis ${pv.ketteBis})` : ""}
              {art === "fla" ? " · braucht Abstrahlung Frei" : ""}
            </p>
            {empty ? (
              <p className="mt-1 text-sm text-ink2" data-testid={`waffe-${art}-leer`}>
                Kein Vorrat mehr.
              </p>
            ) : art === "mine" ? (
              <button
                type="button"
                aria-pressed={sel?.art === "mine"}
                disabled={!mineOk || !afford}
                onClick={() => pick("mine", null)}
                className={`mt-1 min-h-11 rounded-lg border px-3 text-sm disabled:opacity-40 ${sel?.art === "mine" ? "border-siegel bg-card font-semibold" : "border-rule bg-card"}`}
                data-testid="waffe-mine-legen"
              >
                {sel?.art === "mine" ? "Mine wird gelegt ✓" : mineOk ? "Mine hier legen" : LEER.mine}
              </button>
            ) : ziele.length === 0 ? (
              <p className="mt-1 text-sm text-ink2" data-testid={`waffe-${art}-leer`}>
                {LEER[art]}
              </p>
            ) : (
              <div className="mt-1 flex flex-wrap gap-1">
                {ziele.map((m) => {
                  const on = sel?.art === art && sel.ziel === m.id;
                  const ch = waffenVorschau(s, art, m.id, RULES).chance ?? 0;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={on}
                      disabled={!on && !afford}
                      onClick={() => pick(art, m)}
                      className={`min-h-11 rounded-lg border px-2 text-sm disabled:opacity-40 ${on ? "border-siegel bg-card font-semibold" : "border-rule bg-card"}`}
                      data-testid="waffe-ziel"
                    >
                      {on ? "Feuer: " : ""}
                      {m.label.replace("?", "")} · {fmtBearing(bearing(s.ship.pos, m.pos))} · {dist(s.ship.pos, m.pos)} Hex · {Math.round(ch * 100)} %
                    </button>
                  );
                })}
                {p.onZielwahl && (
                  <button
                    type="button"
                    aria-pressed={p.zielwahl === art}
                    disabled={!afford}
                    onClick={() => p.onZielwahl?.(p.zielwahl === art ? null : art)}
                    className="min-h-11 rounded-lg border border-dashed border-rule px-2 text-sm disabled:opacity-40"
                    data-testid={`waffe-${art}-karte`}
                  >
                    {p.zielwahl === art ? "Zielwahl abbrechen" : "Auf der Karte wählen"}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {sel && v && (
        <p role="alert" className="rounded-lg border border-siegel bg-siegel-bg px-2 py-1 text-xs" data-testid="waffe-warnung">
          Achtung, {v.name}: {v.text}
          {v.chance !== null && sel.art !== "mine" ? ` · Treffer ${Math.round(v.chance * 100)} %` : ""}. Nach dem Schuss kennt die Küste deinen Ort – danach Haken schlagen und still werden.
          {sel.art === "fla" ? (o.emission === "frei" ? " Abstrahlung steht dafür auf Frei." : " Abstrahlung auf Frei stellen – sonst geht die Luftabwehr nicht!") : ""}
        </p>
      )}
    </div>
  );
}
