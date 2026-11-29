// Einstieg der Anleitung: Bilderliste laden, Kapitel setzen, in A4-Seiten umbrechen. skripte/pdf.mjs wartet auf
// window.__anleitung und druckt dann das PDF.
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./stil.css";
import "./teile.css";
import { Anleitung } from "./Anleitung.tsx";
import { BilderKontext, type Bilder } from "./bausteine.tsx";
import { buildToc, fillToc, paginate } from "./seiten.ts";
import { DATUM, VERSION } from "./daten.ts";

declare global {
  interface Window {
    __anleitung?: { seiten: number; warnungen: string[]; ziele: Record<string, number> };
  }
}

const DPI = 220;
const PX_PER_MM = 96 / 25.4;

function resample(img: HTMLImageElement): void {
  const mm = img.getBoundingClientRect().width / PX_PER_MM;
  const target = Math.round((mm / 25.4) * DPI);
  if (!img.naturalWidth || !mm || img.naturalWidth <= target * 1.1) return;
  const c = document.createElement("canvas");
  c.width = target;
  c.height = Math.round((img.naturalHeight * target) / img.naturalWidth);
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  img.src = c.toDataURL("image/jpeg", 0.82);
}

async function start() {
  let bilder: Bilder = {};
  try {
    const res = await fetch("bilder/bilder.json", { cache: "no-store" });
    if (res.ok) bilder = (await res.json()) as Bilder;
  } catch {
    /* ohne Bilder: Platzhalter */
  }
  const root = document.getElementById("root") as HTMLElement;
  root.innerHTML = `<div id="fluss"></div><div class="seiten"></div>`;
  const fluss = root.querySelector("#fluss") as HTMLElement;
  const reactRoot = createRoot(fluss);
  flushSync(() =>
    reactRoot.render(
      <BilderKontext.Provider value={bilder}>
        <Anleitung />
      </BilderKontext.Provider>,
    ),
  );
  await document.fonts.ready;
  await Promise.all([...fluss.querySelectorAll("img")].map((img) => (img.complete ? Promise.resolve() : img.decode().catch(() => undefined))));
  // Bilder auf Druckauflösung (220 dpi in ihrer gesetzten Breite) bringen: hält das PDF klein
  for (const img of fluss.querySelectorAll("img")) resample(img);
  // React-Baum kopieren: der Umbruch verschiebt Knoten, React soll davon nichts merken
  const copy = fluss.cloneNode(true) as HTMLElement;
  reactRoot.unmount();
  fluss.replaceWith(copy);
  copy.id = "fluss";
  buildToc(copy);
  const seiten = root.querySelector(".seiten") as HTMLElement;
  const r = paginate(copy, seiten, { links: "Signatur · Anleitung", rechts: "", fuss: `Version ${VERSION} · Stand ${DATUM}` });
  const missing = fillToc(seiten, r.ziele);
  if (missing.length) r.warnungen.push(`Verweisziele fehlen: ${missing.join(", ")}`);
  copy.remove();
  document.title = `Signatur – Anleitung ${VERSION}`;
  window.__anleitung = r;
}

void start();
