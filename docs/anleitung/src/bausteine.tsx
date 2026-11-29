// Bausteine der Kapitel: Kapitel, Kästen (Tipp, Warnung, Beispiel, Merke), Bilder mit nummerierten Markierungen,
// Einheitenkarte, Kettengrafik. Bilder kommen aus bilder/bilder.json (skripte/bilder.mjs, aus dem echten Spiel).
import { createContext, useContext, type ReactNode } from "react";
import { kap, type KapitelId } from "./ordnung.ts";

export interface Marke {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface BildInfo {
  datei: string;
  w: number;
  h: number;
  art: "handy" | "pc" | "ausschnitt";
  marken: Marke[];
}
export type Bilder = Record<string, BildInfo>;

export const BilderKontext = createContext<Bilder>({});
/** In einer Bildzeile steht die Legende unter dem Bild (sonst wird sie zu schmal). */
const ZeileKontext = createContext(false);

/** Ein Kapitel beginnt immer auf einer neuen Seite; Titel im Seitenkopf. Die Nummer kommt aus ordnung.ts (Anhänge: `nr`). */
export function Kapitel(p: { id: string; nr?: string; titel: string; vorspann?: ReactNode; children: ReactNode }) {
  const nr = p.nr ?? kap(p.id as KapitelId);
  const label = typeof nr === "number" ? `Kapitel ${nr}` : `Anhang ${nr}`;
  return (
    <section className="kapitel" data-kapitel={p.id} data-titel={p.titel} data-nr={label} data-kurz={String(nr)}>
      <h1 id={p.id}>
        <span className="nr">{label}</span>
        {p.titel}
      </h1>
      {p.vorspann && <p className="vorspann">{p.vorspann}</p>}
      {p.children}
    </section>
  );
}

/** Abschnitt im Inhaltsverzeichnis. */
export function H2({ id, children }: { id: string; children: ReactNode }) {
  return <h2 id={id}>{children}</h2>;
}

function Kasten({ art, titel, children }: { art: string; titel: string; children: ReactNode }) {
  return (
    <aside className={`kasten ${art}`}>
      <div className="k-titel">{titel}</div>
      {children}
    </aside>
  );
}
export const Tipp = (p: { titel?: string; children: ReactNode }) => <Kasten art="tipp" titel={p.titel ?? "Tipp"}>{p.children}</Kasten>;
export const Warnung = (p: { titel?: string; children: ReactNode }) => <Kasten art="warnung" titel={p.titel ?? "Achtung"}>{p.children}</Kasten>;
export const Beispiel = (p: { titel?: string; children: ReactNode }) => <Kasten art="beispiel" titel={p.titel ?? "Beispiel"}>{p.children}</Kasten>;
export const Merke = (p: { titel?: string; children: ReactNode }) => <Kasten art="merke" titel={p.titel ?? "Merke"}>{p.children}</Kasten>;

const BREITE: Record<BildInfo["art"], number> = { handy: 62, pc: 174, ausschnitt: 120 };

/** Bildschirmfoto aus dem Spiel; `legende` nummeriert die Markierungen (Reihenfolge wie beim Aufnehmen). */
export function Bild(p: { name: string; breite?: number; legende?: Record<string, ReactNode>; unter?: ReactNode; neben?: boolean }) {
  const bilder = useContext(BilderKontext);
  const zeile = useContext(ZeileKontext);
  const b = bilder[p.name];
  const legend = p.legende ?? {};
  const ids = Object.keys(legend);
  const marks = b ? b.marken.filter((m) => ids.includes(m.id)) : [];
  const num = new Map(marks.map((m, i) => [m.id, i + 1]));
  const order = [...marks.map((m) => m.id), ...ids.filter((id) => !num.has(id))];
  let width = p.breite ?? (b ? BREITE[b.art] : 60);
  if (b && b.art === "ausschnitt" && !p.breite) width = Math.min(174, b.w * 0.3);
  if (b) width = Math.min(width, ((zeile ? 120 : 150) * b.w) / b.h); // höchstens 15 cm hoch (in einer Bildzeile 12 cm)
  const r = b ? (2.2 * b.w) / width : 0; // Kreisradius 2,2 mm auf Papier
  const figure = (
    <figure className="bild" data-bild={p.name}>
      <div className="rahmen" style={{ width: `${width}mm`, maxWidth: "100%" }}>
        {b ? (
          <>
            <img src={`bilder/${b.datei}`} alt={typeof p.unter === "string" ? p.unter : p.name} width={b.w} height={b.h} />
            {marks.length > 0 && (
              <svg className="marken" viewBox={`0 0 ${b.w} ${b.h}`} aria-hidden="true">
                {marks.map((m) => (
                  <g key={m.id}>
                    <rect x={m.x} y={m.y} width={m.w} height={m.h} rx={r * 0.4} fill="none" stroke="#a8321f" strokeWidth={r * 0.18} />
                    <circle cx={Math.max(r, Math.min(b.w - r, m.x + r * 0.9))} cy={Math.max(r, Math.min(b.h - r, m.y + r * 0.9))} r={r} fill="#a8321f" stroke="#fff" strokeWidth={r * 0.15} />
                    <text x={Math.max(r, Math.min(b.w - r, m.x + r * 0.9))} y={Math.max(r, Math.min(b.h - r, m.y + r * 0.9)) + r * 0.42} textAnchor="middle" fontSize={r * 1.25} fontWeight={600} fill="#fff" fontFamily="IBM Plex Sans, sans-serif">
                      {num.get(m.id)}
                    </text>
                  </g>
                ))}
              </svg>
            )}
          </>
        ) : (
          <div className="fehlt">Bild „{p.name}“ fehlt – `npm run anleitung` erzeugt es aus dem Spiel.</div>
        )}
      </div>
      {p.unter && <figcaption>{p.unter}</figcaption>}
    </figure>
  );
  if (!ids.length) return figure;
  const list = (
    <ol className="legende">
      {order.map((id) => (
        <li key={id}>
          <span className={`n ${num.has(id) ? "" : "leer"}`}>{num.get(id) ?? "–"}</span>
          <span>{legend[id]}</span>
        </li>
      ))}
    </ol>
  );
  if (p.neben ?? (b?.art !== "pc" && !zeile)) {
    return (
      <div className="bild-mit-legende" style={{ gridTemplateColumns: `${Math.min(width, 90)}mm 1fr` }}>
        {figure}
        {list}
      </div>
    );
  }
  return (
    <div className="bild-block">
      {figure}
      {list}
    </div>
  );
}

/** Mehrere Bilder nebeneinander (z. B. zwei Handy-Bilder). */
export function BildZeile({ children, spalten = 2 }: { children: ReactNode; spalten?: number }) {
  return (
    <ZeileKontext.Provider value={true}>
      <div className="bild-zeile" style={{ gridTemplateColumns: `repeat(${spalten}, 1fr)` }}>
        {children}
      </div>
    </ZeileKontext.Provider>
  );
}

/** Begriff beim ersten Auftreten (mit Erklärung im Satz). */
export const Begriff = ({ children }: { children: ReactNode }) => <dfn>{children}</dfn>;

/** „Kapitel N (S. x)“ als Verweis auf ein Kapitel (oder einen Abschnitt darin: `ziel`). */
export function KapVerweis({ id, ziel }: { id: KapitelId; ziel?: string }) {
  return <Verweis ziel={ziel ?? id}>Kapitel {kap(id)}</Verweis>;
}

/** Querverweis mit Seitenzahl (wird nach dem Umbruch eingesetzt): „Kapitel 6 (S. 23)“. */
export function Verweis({ ziel, children }: { ziel: string; children: ReactNode }) {
  return (
    <a href={`#${ziel}`}>
      {children} (<span data-seitenverweis={ziel}>S. –</span>)
    </a>
  );
}
