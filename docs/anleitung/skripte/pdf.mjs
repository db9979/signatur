// Druckt die gebaute Anleitung (ausgabe/html, schon mit Bildern) per Chromium als PDF: A4, Seitenzahlen, Kopf und
// Fuß, Inhaltsverzeichnis mit Links, Lesezeichen aus den Überschriften, Schriften eingebettet. Schreibt dazu eine
// Begleitdatei mit Version, Seitenzahl und Prüfsumme (der Test in apps/signatur vergleicht sie mit package.json).
//
// Aufruf: node docs/anleitung/skripte/pdf.mjs [--seiten 1,5,12 --png <ordner>]
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const here = new URL("..", import.meta.url).pathname;
const html = join(here, "ausgabe/html");
const repo = new URL("../../../", import.meta.url).pathname;
const pub = join(repo, "apps/signatur/public/anleitung");
const args = process.argv.slice(2);
const opt = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff" };

export async function serveDir(dir, port) {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = join(dir, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!file.startsWith(dir) || !existsSync(file)) {
      res.statusCode = 404;
      res.end("fehlt");
      return;
    }
    res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
    res.end(readFileSync(file));
  });
  await new Promise((r) => server.listen(port, r));
  return server;
}

export async function renderPdf({ pages = [], pngDir = null, port = 5196 } = {}) {
  const pkg = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));
  const server = await serveDir(html, port);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 1400 }, deviceScaleFactor: 2 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
    await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => !!window.__anleitung, null, { timeout: 60000 });
    await page.evaluate(() => Promise.all([...document.images].map((i) => (i.complete ? null : i.decode().catch(() => null)))));
    const info = await page.evaluate(() => window.__anleitung);
    for (const w of info.warnungen) console.warn(`Anleitung: ${w}`);
    if (errors.length) throw new Error(`Fehler in der Anleitung: ${errors.join(" | ")}`);
    const pdfPath = join(here, "ausgabe/signatur-anleitung.pdf");
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: pdfPath, format: "A4", printBackground: true, preferCSSPageSize: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, outline: true, tagged: true });
    await page.emulateMedia({ media: "screen" });
    if (pngDir && pages.length) {
      mkdirSync(pngDir, { recursive: true });
      for (const n of pages) {
        const el = page.locator(`.seite[data-seite="${n}"]`);
        if (await el.count()) await el.screenshot({ path: join(pngDir, `seite-${String(n).padStart(2, "0")}.png`) });
      }
    }
    const buf = readFileSync(pdfPath);
    mkdirSync(pub, { recursive: true });
    copyFileSync(pdfPath, join(pub, "signatur-anleitung.pdf"));
    const meta = { version: pkg.version, seiten: info.seiten, bytes: buf.length, sha256: createHash("sha256").update(buf).digest("hex"), erzeugt: new Date().toISOString() };
    writeFileSync(join(pub, "signatur-anleitung.json"), `${JSON.stringify(meta, null, 2)}\n`);
    console.log(`Anleitung: ${info.seiten} Seiten, ${(buf.length / 1e6).toFixed(1)} MB → apps/signatur/public/anleitung/signatur-anleitung.pdf`);
    return meta;
  } finally {
    await browser.close();
    server.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pages = (opt("--seiten") ?? "").split(",").filter(Boolean).map(Number);
  await renderPdf({ pages, pngDir: opt("--png") ?? null });
}
