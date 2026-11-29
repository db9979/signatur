// Service Worker (public/sw.js) ohne Browser: nur bekannte App-Seiten bekommen offline die App-Hülle, nur echte
// HTML-Antworten werden als index.html abgelegt, Ziele von Benachrichtigungen nur auf der eigenen Herkunft.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script, createContext } from "node:vm";

type Listener = (e: Record<string, unknown>) => void;

function load() {
  const on: Record<string, Listener> = {};
  const put: string[] = [];
  const shown: Record<string, unknown>[] = [];
  const cache = { put: async (k: string) => void put.push(k), match: async () => undefined, keys: async () => [], add: async () => undefined, addAll: async () => undefined, delete: async () => true };
  const sandbox = {
    self: {
      addEventListener: (t: string, f: Listener) => (on[t] = f),
      registration: { showNotification: async (_t: string, o: Record<string, unknown>) => void shown.push(o) },
      clients: { claim: async () => undefined },
    },
    caches: { open: async () => cache, match: async () => undefined, keys: async () => [], delete: async () => true },
    location: { origin: "https://signatur.test" },
    URL,
    Response: { error: () => "fehler" },
    fetch: async () => ({ status: 200, headers: new Map([["content-type", "text/html; charset=utf-8"]]), clone() { return this; } }),
  };
  new Script(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8")).runInContext(createContext(sandbox));
  const navigate = async (path: string, res?: unknown) => {
    if (res) sandbox.fetch = async () => res as never;
    let answered: Promise<unknown> | null = null;
    on.fetch?.({ request: { url: `https://signatur.test${path}`, method: "GET", mode: "navigate" }, respondWith: (p: Promise<unknown>) => (answered = p) });
    if (answered) await answered;
    await new Promise((r) => setTimeout(r, 0));
    return answered !== null;
  };
  return { on, put, shown, navigate };
}

test("SW: nur bekannte App-Seiten als index.html; Fehlerseiten nicht ablegen", async () => {
  const sw = load();
  assert.equal(await sw.navigate("/x.js"), false, "unbekannte Seite: Service Worker hält sich raus");
  assert.equal(await sw.navigate("/irgendwas/tief"), false);
  assert.equal(await sw.navigate("/"), true);
  assert.equal(await sw.navigate("/partie/12"), true);
  assert.equal(await sw.navigate("/einladung/K7Q2PX"), true);
  assert.deepEqual(sw.put, ["/index.html", "/index.html", "/index.html"]);
  sw.put.length = 0;
  await sw.navigate("/bestenliste", { status: 502, headers: new Map([["content-type", "text/html"]]), clone() { return this; } });
  await sw.navigate("/konto", { status: 200, headers: new Map([["content-type", "application/json"]]), clone() { return this; } });
  assert.deepEqual(sw.put, [], "502 und Nicht-HTML werden nicht zur App-Hülle");
});

test("SW: Push-Ziel nur gleiche Herkunft (kein //host)", async () => {
  const sw = load();
  const push = (url: unknown) => sw.on.push?.({ data: { json: () => ({ title: "t", body: "b", url }) }, waitUntil: () => undefined });
  for (const [u, want] of [["/partie/3", "/partie/3"], ["//boese.example/x", "/"], ["/\\boese.example", "/"], ["https://boese.example", "/"], [42, "/"]] as const) {
    push(u);
    const data = (sw.shown.at(-1) as { data: { url: string } }).data;
    assert.equal(data.url, want, String(u));
  }
});
