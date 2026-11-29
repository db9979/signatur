// Hilfe für test/klang.test.ts: kleiner HTTP-Server, der die Quellen unter src/audio als JavaScript ausliefert
// (Typen entfernt mit node:module stripTypeScriptTypes), und ein Chromium (Playwright), in dem messung.ts im
// OfflineAudioContext rendert. Ohne installiertes Chromium: null (der Test wird dann übersprungen).
import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import type { AddressInfo } from "node:net";
import type { Browser, Page } from "playwright";

const SRC = new URL("../src/audio/", import.meta.url);

function serve(): Promise<Server> {
  const server = createServer(async (req, res) => {
    const name = (req.url ?? "/").replace(/^\/+/, "").split("?")[0] ?? "";
    if (name === "") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<!doctype html><title>Klangmessung</title>");
      return;
    }
    if (!/^[a-z-]+\.ts$/.test(name)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const code = stripTypeScriptTypes(await readFile(new URL(name, SRC), "utf8"));
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      res.end(code);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

export interface Lab {
  page: Page;
  close: () => Promise<void>;
}

/** Browser mit geladener Messseite; null, wenn kein Chromium verfügbar ist. */
export async function openLab(): Promise<Lab | null> {
  let browser: Browser;
  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch();
  } catch {
    return null;
  }
  const server = await serve();
  const { port } = server.address() as AddressInfo;
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}/`);
  return {
    page,
    close: async () => {
      await browser.close();
      await new Promise((ok) => server.close(ok));
    },
  };
}
