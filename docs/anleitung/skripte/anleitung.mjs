// `npm run anleitung`: baut das Spiel, rechnet die abgeleiteten Zahlen, macht alle Bildschirmfotos aus dem echten
// Spiel (mit Server für Konto, Bestenliste, Admin), baut die Anleitung und druckt sie als PDF nach
// apps/signatur/public/anleitung/ (eingecheckt). Die HTML-Fassung liegt danach in docs/anleitung/ausgabe/html.
//
// Schalter: --ohne-bau (Spiel nicht neu bauen), --ohne-bilder (vorhandene Fotos nehmen),
//           --nur <szenen> (nur diese Fotos neu, z. B. --nur start,fahrt), --seiten 1,5 --png <ordner> (Seiten als Bild)
import { execFileSync } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { BILDER, bilderMachen } from "./bilder.mjs";
import { renderPdf } from "./pdf.mjs";

const repo = new URL("../../../", import.meta.url).pathname;
const args = process.argv.slice(2);
const has = (k) => args.includes(k);
const opt = (k) => (args.indexOf(k) >= 0 ? args[args.indexOf(k) + 1] : undefined);
const run = (cmd, a, env = {}) => execFileSync(cmd, a, { cwd: repo, stdio: "inherit", env: { ...process.env, ...env } });
const node = process.execPath;
const vite = join(repo, "node_modules/vite/bin/vite.js");

if (!has("--ohne-bau")) run("npm", ["run", "build"]);
run(node, ["--disable-warning=ExperimentalWarning", "docs/anleitung/skripte/daten.mjs"]);
run(node, [join(repo, "node_modules/typescript/bin/tsc"), "-p", "docs/anleitung/tsconfig.json", "--noEmit"]);
if (!has("--ohne-bilder")) await bilderMachen(opt("--nur")?.split(",") ?? null);
run(node, [vite, "build", "--config", "docs/anleitung/vite.config.ts"]);
const html = join(repo, "docs/anleitung/ausgabe/html");
if (existsSync(BILDER)) cpSync(BILDER, join(html, "bilder"), { recursive: true });
const seiten = (opt("--seiten") ?? "").split(",").filter(Boolean).map(Number);
await renderPdf({ pages: seiten, pngDir: opt("--png") ?? null });
