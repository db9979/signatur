// Alle Bildschirmfotos der Anleitung aus dem gebauten Spiel (apps/signatur/dist): Vorschau starten, Szenen
// durchspielen, Bilder und bilder.json (Größen, Markierungen) nach ausgabe/bilder schreiben.
// Aufruf: node docs/anleitung/skripte/bilder.mjs [--nur start,fahrt,anflug,uboot,offen,geleit,tag,feldzug,waffen,server,partie]
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { Fotoalbum } from "./bilder-hilfen.mjs";
import { anflugbilder, fahrtbilder } from "./bilder-fahrt.mjs";
import { startbilder } from "./bilder-start.mjs";
import { feldzugbilder, geleitbilder, offenbilder, tagesbilder, ubootbilder } from "./bilder-inhalte.mjs";
import { serverbilder } from "./bilder-server.mjs";
import { waffenbilder } from "./bilder-waffen.mjs";
import { partiebilder } from "./bilder-partie.mjs";

const repo = new URL("../../../", import.meta.url).pathname;
export const BILDER = join(repo, "docs/anleitung/ausgabe/bilder");

const SZENEN = {
  start: startbilder,
  fahrt: fahrtbilder,
  anflug: anflugbilder,
  uboot: ubootbilder,
  offen: offenbilder,
  geleit: geleitbilder,
  tag: tagesbilder,
  feldzug: feldzugbilder,
  waffen: waffenbilder,
  server: (album, browser) => serverbilder(album, browser),
  partie: (album, browser) => partiebilder(album, browser),
};

export async function bilderMachen(nur = null) {
  if (!existsSync(join(repo, "apps/signatur/dist/index.html"))) throw new Error("Spiel nicht gebaut: erst npm run build");
  const keep = nur && existsSync(join(BILDER, "bilder.json"));
  if (!keep) rmSync(BILDER, { recursive: true, force: true });
  mkdirSync(BILDER, { recursive: true });
  const port = 5193;
  const base = `http://localhost:${port}`;
  const preview = spawn("node", [join(repo, "node_modules/vite/bin/vite.js"), "preview", "--port", String(port), "--strictPort"], { cwd: join(repo, "apps/signatur"), stdio: "ignore" });
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {
      /* startet noch */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const album = new Fotoalbum(BILDER);
  if (keep) album.bilder = JSON.parse(readFileSync(join(BILDER, "bilder.json"), "utf8"));
  const browser = await chromium.launch();
  try {
    for (const [k, fn] of Object.entries(SZENEN)) if (!nur || nur.includes(k)) await fn(album, browser, base);
  } finally {
    await browser.close();
    preview.kill();
    album.speichern();
  }
  return album;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf("--nur");
  await bilderMachen(i > 0 ? process.argv[i + 1].split(",") : null);
}
