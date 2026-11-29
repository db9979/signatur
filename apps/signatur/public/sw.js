// Service Worker für Signatur: App-Hülle und alle Programmteile (precache.json, beim Bau erzeugt) offline ablegen.
// Navigation zuerst aus dem Netz (damit Updates ankommen), sonst aus dem Cache; Teile alter Versionen fliegen raus.
// Die Schnittstelle (/api/) wird nie zwischengespeichert; die Anleitung (/anleitung/) zuerst aus dem Netz, offline aus dem Cache. Dazu Web-Push (Testpush, ab 0.6.0 „Du bist dran“).
const CACHE = "signatur-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"];
// Nur bekannte Seiten der App bekommen offline die App-Hülle (index.html); alles andere (z. B. /x.js) nie.
const ROUTES = [/^\/$/, /^\/index\.html$/, /^\/(bestaetigen|passwort-neu|bestenliste|anmelden|konto|partien)\/?$/, /^\/partie\/\d{1,9}\/?$/, /^\/einladung\/[A-Za-z0-9]{6}\/?$/];
const appRoute = (path) => ROUTES.some((re) => re.test(path));
/** Ziel einer Benachrichtigung: nur ein Pfad der eigenen Herkunft („/…“, nicht „//host“ oder „/\host“). */
const sameOriginPath = (u) => (typeof u === "string" && /^\/(?![\/\\])/.test(u) ? u : "/");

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
  if (url.pathname.startsWith("/api/") || url.pathname === "/healthz" || url.pathname === "/version") return; // immer Netz
  if (url.pathname.startsWith("/anleitung/")) {
    // Anleitung (PDF): zuerst aus dem Netz, damit sie aktuell ist; eine Kopie bleibt für offline liegen.
    // Vor dem Navigationszweig, sonst landete das PDF als /index.html im Cache.
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(() => caches.match(url.pathname).then((hit) => hit ?? Response.error())),
    );
    return;
  }
  if (e.request.mode === "navigate") {
    if (!appRoute(url.pathname)) return; // unbekannte Seite: wie ohne Service Worker
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          // Nur eine echte App-Hülle ablegen (200, HTML) – nie Fehlerseiten oder andere Inhalte
          if (res.status === 200 && (res.headers.get("content-type") || "").startsWith("text/html")) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put("/index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("/index.html").then((hit) => hit ?? Response.error())),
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

self.addEventListener("push", (e) => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {
    d = { body: e.data ? e.data.text() : "" };
  }
  const title = typeof d.title === "string" ? d.title : "Signatur";
  e.waitUntil(self.registration.showNotification(title, { body: typeof d.body === "string" ? d.body : "", tag: d.tag, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: sameOriginPath(d.url) } }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = sameOriginPath(e.notification.data && e.notification.data.url);
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) return c.navigate(url).then((w) => (w ?? c).focus());
      return self.clients.openWindow(url);
    }),
  );
});
