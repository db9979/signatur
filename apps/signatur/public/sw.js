// Service Worker für Signatur: App-Hülle und alle Programmteile (precache.json, beim Bau erzeugt) offline ablegen.
// Navigation zuerst aus dem Netz (damit Updates ankommen), sonst aus dem Cache; Teile alter Versionen fliegen raus.
const CACHE = "signatur-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"];

async function precache() {
  const res = await fetch("/precache.json", { cache: "no-store" });
  if (!res.ok) return;
  const { files } = await res.json();
  if (!Array.isArray(files)) return;
  const keep = new Set(files);
  const c = await caches.open(CACHE);
  for (const f of files) {
    if (!(await c.match(f))) await c.add(f).catch(() => undefined);
  }
  for (const req of await c.keys()) {
    const path = new URL(req.url).pathname;
    if (path.startsWith("/assets/") && !keep.has(path)) await c.delete(req);
  }
}

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => precache().catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "precache") e.waitUntil(precache().catch(() => undefined));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/index.html", copy));
          return res;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ??
        fetch(e.request).then((res) => {
          if (res.ok && (url.pathname.startsWith("/assets/") || SHELL.includes(url.pathname))) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        }),
    ),
  );
});
