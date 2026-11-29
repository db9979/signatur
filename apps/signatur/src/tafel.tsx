// Prüftafel (nur Entwicklung, `vite` → /tafel.html, nicht im gebauten Spiel): alle Einheiten als Spielmarke sicher,
// vermutet und aktiv, in Kartengröße (ganze Karte am Handy, 44-px-Feld) und groß; dazu die eigenen Schiffe.
// ?dunkel = Dunkelmodus, ?nacht = Nacht-Überlagerung, ?still = ohne Bewegung.
import { createRoot } from "react-dom/client";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "./styles.css";
import { splitUnit } from "./core.ts";
import { defaultActivity } from "./lage/aktivitaet.ts";
import { ALL_UNITS, unitInfo } from "./lage/einheiten.ts";
import { Spielmarke } from "./components/karte/Spielmarke.tsx";
import { OwnShip } from "./components/karte/EigeneSchiffe.tsx";

const q = location.search;
const still = q.includes("still");
const night = q.includes("nacht");

function Tile({ children, px }: { children: React.ReactNode; px: number }) {
  // 1 Kartenfeld = 17,3 Einheiten; px = Bildpunkte je Feld
  const span = 34;
  return (
    <svg viewBox={`${-span / 2} ${-span / 2} ${span} ${span}`} width={(px * span) / 17.3} height={(px * span) / 17.3} style={{ background: "var(--sg-deep)", display: "block" }}>
      {children}
      {night && <rect x={-span / 2} y={-span / 2} width={span} height={span} fill="var(--sg-night)" opacity={0.35} pointerEvents="none" />}
    </svg>
  );
}

function Tafel() {
  return (
    <div className="p-3" data-testid="tafel">
      <h1 className="font-serif text-2xl font-semibold">Einheitentafel</h1>
      <p className="mb-2 text-sm text-ink2">Je Einheit: sicher · vermutet · aktiv – in 44-px-Feldern; rechts groß. Unten die Größe auf der ganzen Karte am Handy (≈ 26 px je Feld).</p>
      <div className="grid gap-1" style={{ gridTemplateColumns: "10rem repeat(3, auto) auto 1fr" }}>
        <div />
        <div className="text-xs text-ink2">sicher</div>
        <div className="text-xs text-ink2">vermutet</div>
        <div className="text-xs text-ink2">aktiv</div>
        <div className="text-xs text-ink2">groß, aktiv</div>
        <div className="text-xs text-ink2">ganze Karte (sicher/vermutet/aktiv)</div>
        {ALL_UNITS.map((k) => {
          const { type, variant } = splitUnit(k);
          const a = defaultActivity(type, variant) ?? (k === "batterie" ? "feuert" : null);
          return (
            <div key={k} className="contents">
              <div className="self-center text-sm font-semibold">{unitInfo(k).name}</div>
              <Tile px={44}><Spielmarke k={k} still={still} /></Tile>
              <Tile px={44}><Spielmarke k={k} look="vermutet" badge="?" still={still} /></Tile>
              <Tile px={44}><Spielmarke k={k} activity={a} still={still} /></Tile>
              <Tile px={96}><Spielmarke k={k} activity={a} still={still} /></Tile>
              <div className="flex items-center gap-1">
                <Tile px={26}><Spielmarke k={k} still={still} /></Tile>
                <Tile px={26}><Spielmarke k={k} look="vermutet" badge="?" still={still} /></Tile>
                <Tile px={26}><Spielmarke k={k} activity={a} still={still} /></Tile>
                <Tile px={26}><Spielmarke k={k} look="wahr" activity={a} still={still} /></Tile>
              </div>
            </div>
          );
        })}
      </div>
      <h2 className="mt-3 font-serif text-xl font-semibold">Eigene Schiffe</h2>
      <div className="flex flex-wrap gap-2">
        {(["korvette", "fregatte", "uboot"] as const).map((c) => (
          <Tile key={c} px={70}><g transform="rotate(35)"><OwnShip cls={c} /></g></Tile>
        ))}
        <Tile px={70}><g transform="rotate(35)"><OwnShip cls="uboot" depth="sehrohr" /></g></Tile>
        <Tile px={70}><g transform="rotate(35)"><OwnShip cls="uboot" depth="tief" /></g></Tile>
        <Tile px={70}><g transform="rotate(35)" fill="var(--sg-moos)" stroke="var(--sg-paper)" strokeWidth={0.6}><Spielmarke k="versorger" side="eigen" /></g></Tile>
        <Tile px={70}><Spielmarke k="frachter" side="neutral" activity="duenung" still={still} /></Tile>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<Tafel />);
