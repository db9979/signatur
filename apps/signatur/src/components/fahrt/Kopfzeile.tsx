// Kopfzeile während der Fahrt: Zug (Zugzahl der Mission), Rumpf, Tag/Nacht und Wetter, Abwehrvorrat mit Zeichen und
// Beschriftung; beim U-Boot Tiefe, Batterie, Torpedos und Geräuschtäuschkörper. Am Handy höchstens zwei Zeilen: oben
// Zug, Rumpf und Umwelt, unten der Vorrat (nur Zeichen und Zahl; Erklärung im Blatt). Ab 640 px eine Zeile.
import type { GameState } from "../../core.ts";
import { DEPTH_NAMES, RULES, WEATHER_NAMES, turnsOf, waffenAn, waffenVorrat } from "../../core.ts";

function Icon({ d, title }: { d: string; title: string }) {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" aria-hidden="true">
      <title>{title}</title>
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const FLA = "M3,13 L11,5 L13,3 L12.5,6 M3,10 L6,13 M9,9 L11,11";
const TK = "M8,8 m-1.5,0 a1.5,1.5 0 1,0 3,0 a1.5,1.5 0 1,0 -3,0 M3,4 l1.2,1.2 M13,4 l-1.2,1.2 M3,12 l1.2,-1.2 M13,12 l-1.2,-1.2 M8,2 v1.6 M8,12.4 V14";
const SUN = "M8,8 m-3,0 a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0 M8,1.5 v1.5 M8,13 v1.5 M1.5,8 h1.5 M13,8 h1.5 M3.4,3.4 l1,1 M11.6,11.6 l1,1 M3.4,12.6 l1,-1 M11.6,4.4 l1,-1";
const BAT = "M2,5 h10 v6 h-10 Z M12,7 h2 v2 h-2 M4,7 v2 M6,7 v2 M8,7 v2";
const TORP = "M1,8 h11 l2,-1.5 v3 l-2,-1.5 M3,6.5 v3";
/** Tiefe kurz für die Handy-Kopfzeile (wie auf den Tiefenknöpfen). */
const DEPTH_SHORT = { aufgetaucht: "Auf", sehrohr: "Sehrohr", tief: "Tief" } as const;
const MOON = "M11.5,10.5 A5,5 0 1,1 6.5,3 A4,4 0 0,0 11.5,10.5 Z";

export function PlayHeader({ game }: { game: GameState }) {
  const ship = game.ship;
  const sub = ship.cls === "uboot"; // U-Boot: mehr Vorrat, am Handy fest zwei Zeilen (Rumpf zum Vorrat in Zeile zwei)
  const hull = (
    <span className="flex items-center gap-1" aria-label={`Rumpf ${ship.hull} von ${ship.hullMax}`} title="Rumpf">
      <span className="hidden sm:inline">Rumpf</span>
      <span className="flex gap-0.5">
        {Array.from({ length: ship.hullMax }, (_, i) => (
          <span key={i} className={`h-3 w-1.5 rounded-sm ${i < ship.hull ? "bg-head-ink" : "bg-head-muted/30"}`} />
        ))}
      </span>
    </span>
  );
  return (
    <div
      className={`flex min-w-0 flex-1 gap-y-0 text-[13px] leading-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:text-sm ${sub ? "flex-col" : "flex-wrap items-center gap-x-2.5"}`}
      data-testid="kopf"
    >
      <div className={sub ? "flex min-w-0 items-center gap-x-2.5 whitespace-nowrap sm:contents" : "contents"}>
        <span className="font-mono">
          Zug {game.turn}/{turnsOf(game, RULES)}
        </span>
        {sub ? <span className="hidden sm:contents">{hull}</span> : hull}
        <span className="flex min-w-0 items-center gap-1 text-head-muted" data-testid="umwelt">
          <Icon d={game.night ? MOON : SUN} title={game.night ? "Nacht" : "Tag"} />
          {game.weather !== "klar" ? (
            <>
              <span className="hidden sm:inline">{game.night ? "Nacht · " : "Tag · "}</span>
              <span className="truncate">{WEATHER_NAMES[game.weather]}</span>
            </>
          ) : game.night ? (
            "Nacht"
          ) : (
            "Tag"
          )}
        </span>
        {ship.fire && <span className="font-semibold text-[#ffab96]">Feuer!</span>}
      </div>
      {sub ? (
        <span className="flex items-center gap-2 whitespace-nowrap text-head-muted sm:contents">
          <span className="contents sm:hidden">{hull}</span>
          <span className="flex items-center gap-2" data-testid="vorrat">
            <span data-testid="kopf-tiefe" className="text-head-ink" title={DEPTH_NAMES[ship.depth ?? "sehrohr"]}>
              <span className="sm:hidden">{DEPTH_SHORT[ship.depth ?? "sehrohr"]}</span>
              <span className="hidden sm:inline">{DEPTH_NAMES[ship.depth ?? "sehrohr"]}</span>
            </span>
            <span
              aria-label={`Batterie ${ship.battery ?? 0} von ${ship.batteryMax ?? RULES.sub.battery}${(ship.battery ?? 0) <= 6 ? ", schwach" : ""}`}
              className={`flex items-center gap-0.5 rounded px-0.5 ${(ship.battery ?? 0) <= 6 ? "bg-[#ffab96] text-head" : ""}`}
              data-testid="kopf-batterie"
              data-schwach={(ship.battery ?? 0) <= 6 ? "1" : undefined}
            >
              <Icon d={BAT} title="Batterie" />
              <span className="text-xs">Bat.</span>
              <span className={`font-mono ${(ship.battery ?? 0) <= 6 ? "font-bold" : "text-head-ink"}`}>{ship.battery ?? 0}</span>
            </span>
            <span aria-label={`Torpedos: ${ship.torpedoes ?? 0}`} className="flex items-center gap-0.5">
              <Icon d={TORP} title="Torpedos" />
              <span className="hidden text-xs sm:inline">Torp.</span>
              <span className="font-mono text-head-ink">{ship.torpedoes ?? 0}</span>
            </span>
            <span aria-label={`Geräuschtäuschkörper: ${ship.noiseDecoys ?? 0}`} className="flex items-center gap-0.5">
              <Icon d={TK} title="Geräuschtäuschkörper" />
              <span className="hidden text-xs sm:inline">GTK</span>
              <span className="font-mono text-head-ink">{ship.noiseDecoys ?? 0}</span>
            </span>
            <WaffenVorrat ship={ship} />
          </span>
        </span>
      ) : (
        <span className="flex items-center gap-2 text-head-muted" data-testid="vorrat">
          <span className="flex items-center gap-0.5" aria-label={`Flugabwehr-Flugkörper: ${ship.flaFk}`} title="Flugabwehr-Flugkörper">
            <Icon d={FLA} title="Flugabwehr-Flugkörper" />
            <span className="font-mono text-head-ink">{ship.flaFk}</span>
            <span className="hidden text-xs sm:inline">Fla</span>
          </span>
          <span className="flex items-center gap-0.5" aria-label={`Täuschkörper-Salven: ${ship.decoys}`} title="Täuschkörper-Salven">
            <Icon d={TK} title="Täuschkörper" />
            <span className="font-mono text-head-ink">{ship.decoys}</span>
            <span className="hidden text-xs sm:inline">Täusch.</span>
          </span>
          <WaffenVorrat ship={ship} />
        </span>
      )}
    </div>
  );
}

/** 0.7: Vorrat der Waffen aus der Ausrüstung (Seezielflugkörper, Leichttorpedos, Minen) – Fla-FK stehen schon oben. */
function WaffenVorrat({ ship }: { ship: GameState["ship"] }) {
  const list = waffenAn(ship, RULES).filter((a) => a !== "fla");
  if (!list.length) return null;
  const KURZ = { seeziel: ["SZFK", "Seezielflugkörper"], ujagd: ["LT", "Leichttorpedos"], mine: ["Minen", "Minen"], fla: ["Fla", "Fla-FK"] } as const;
  return (
    <>
      {list.map((a) => (
        <span key={a} className="flex items-center gap-0.5" aria-label={`${KURZ[a][1]}: ${waffenVorrat(ship, a, RULES)}`} title={KURZ[a][1]} data-testid={`vorrat-${a}`}>
          <span className="font-mono text-head-ink">{waffenVorrat(ship, a, RULES)}</span>
          <span className="text-xs">{KURZ[a][0]}</span>
        </span>
      ))}
    </>
  );
}
