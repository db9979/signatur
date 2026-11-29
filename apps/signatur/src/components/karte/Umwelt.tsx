// Umwelt über der Karte: Nacht (dunkel, nur die eigene Sichtweite bleibt hell), Dunst (Schleier mit ziehenden
// Schwaden). Seegang zeigt das Gelände selbst (stärkere Wellen). Weitere Überlagerungen (Wetterzellen, Regen) hier anfügen.
import type { Env } from "../../core.ts";
import { RULES } from "../../core.ts";
import { HEX_W } from "../mapGeom.ts";

export function EnvLayer(p: { env: Env; uid: string; w: number; h: number; ship: { x: number; y: number } | null }) {
  const { env, uid, w, h, ship } = p;
  if (!env.night && env.weather !== "dunst") return null;
  const sight = Math.max(1, RULES.ownSight + (env.night ? RULES.night.ownSight : 0) + (env.weather === "dunst" ? -1 : 0));
  const r = (sight + 0.6) * HEX_W;
  const mask = ship ? `url(#sicht-${uid})` : undefined;
  return (
    <g pointerEvents="none" data-layer="umwelt" data-nacht={env.night ? "1" : undefined} data-dunst={env.weather === "dunst" ? "1" : undefined}>
      <defs>
        <radialGradient id={`loch-${uid}`}>
          <stop offset="0.55" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </radialGradient>
        <mask id={`sicht-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
          <rect x="0" y="0" width={w} height={h} fill="#fff" />
          {ship && <circle cx={ship.x} cy={ship.y} r={r} fill={`url(#loch-${uid})`} />}
        </mask>
        <radialGradient id={`schwade-${uid}`}>
          <stop offset="0" stopColor="var(--sg-haze)" stopOpacity="0.85" />
          <stop offset="1" stopColor="var(--sg-haze)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {env.weather === "dunst" && (
        <g mask={mask}>
          <rect x="0" y="0" width={w} height={h} fill="var(--sg-haze)" opacity={0.42} />
          <g className="sg-drift">
            {[0.15, 0.45, 0.75].map((f, i) => (
              <ellipse key={i} cx={w * f} cy={h * (0.2 + 0.3 * i)} rx={w * 0.35} ry={h * 0.09} fill={`url(#schwade-${uid})`} />
            ))}
          </g>
        </g>
      )}
      {env.night && <rect x="0" y="0" width={w} height={h} fill="var(--sg-night)" style={{ opacity: "var(--sg-night-op)" }} mask={mask} />}
      {env.night && ship && <circle cx={ship.x} cy={ship.y} r={r * 0.97} fill="none" stroke="var(--sg-see)" strokeWidth={0.35} strokeDasharray="1 1.5" opacity={0.7} />}
    </g>
  );
}
