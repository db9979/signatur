// Abgleich im Browser: Geräte-Kennung, Metadaten im localStorage, Anbindung an /api/abgleich, ein Lauf zur Zeit,
// Anstöße (Start, Anmelden, wieder online, Fahrtende, sichtbar werden, alle zwei Minuten). Die Logik steckt in abgleich.ts.
import { get, post, ApiError } from "./api.ts";
import { noteChanges, syncOnce, type Meta, type PutResult, type Question, type RemoteItem, type RemoteMeta, type SyncIO, type SyncReport } from "./abgleich.ts";

const META_KEY = "signatur.abgleich.v1";
const DEVICE_KEY = "signatur.geraet.v1";
export const ANSTOSS = "signatur:abgleich"; // window-Ereignis: „bitte bald abgleichen“ (z. B. Fahrtende)
export const FERTIG = "signatur:abgleich-fertig"; // window-Ereignis nach jedem Lauf (detail: SyncReport | null)

export interface Device {
  id: string;
  name: string;
}

function lsGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function lsSet(k: string, v: string | null): void {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* Speicher voll oder gesperrt */
  }
}

/** Gerätename ohne Personenbezug, nur aus Browser und System („Firefox auf Android“). */
export function deviceName(ua: string): string {
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux|X11/.test(ua) ? "Linux" : "Gerät";
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\/|CriOS\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${br} auf ${os}`;
}

export function device(): Device {
  try {
    const d = JSON.parse(lsGet(DEVICE_KEY) ?? "null") as Device | null;
    if (d && typeof d.id === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(d.id)) return d;
  } catch {
    /* neu anlegen */
  }
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const d = { id: `g-${[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")}`, name: deviceName(typeof navigator !== "undefined" ? navigator.userAgent : "") };
  lsSet(DEVICE_KEY, JSON.stringify(d));
  return d;
}

export function loadMeta(user: number): Meta {
  try {
    const m = JSON.parse(lsGet(META_KEY) ?? "null") as Meta | null;
    if (m && m.user === user && m.keys && typeof m.keys === "object") return m;
  } catch {
    /* neu */
  }
  return { user, keys: {} };
}
const saveMeta = (m: Meta) => lsSet(META_KEY, JSON.stringify(m));

export function lastSync(user: number): number | null {
  return loadMeta(user).last ?? null;
}

/** Lokale Änderungen mit Zeit vormerken (auch offline). */
export function noteLocal(user: number): void {
  const m = loadMeta(user);
  noteChanges(browserIO(async () => false), m);
  saveMeta(m);
}

function browserIO(ask: (q: Question) => Promise<boolean>): SyncIO {
  const d = device();
  return {
    get: lsGet,
    set: lsSet,
    now: () => Date.now(),
    fetchMeta: async () => (await get<{ items: RemoteMeta[] }>("/api/abgleich?meta=1")).items,
    fetchValues: async (keys) => (await get<{ items: RemoteItem[] }>(`/api/abgleich?keys=${encodeURIComponent(keys.join(","))}`)).items,
    put: async (items) => {
      const out: PutResult[] = [];
      // in kleinen Paketen (Server: höchstens 20 Einträge und 1,5 MB je Anfrage)
      for (const it of items) {
        const r = await post<{ results: PutResult[] }>("/api/abgleich", { device: d.id, deviceName: d.name, items: [it] });
        out.push(...r.results);
      }
      return out;
    },
    ask,
  };
}

let running: Promise<SyncReport | null> | null = null;

/** Abgleich ausführen (ein Lauf zur Zeit). Liefert null, wenn offline oder nicht angemeldet. */
export function runSync(user: number, ask: (q: Question) => Promise<boolean>): Promise<SyncReport | null> {
  if (running) return running;
  running = (async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
    const m = loadMeta(user);
    try {
      const r = await syncOnce(browserIO(ask), m);
      saveMeta(m);
      return r;
    } catch (e) {
      saveMeta(m); // bereits Abgeglichenes behalten
      if (e instanceof ApiError && (e.status === 0 || e.status === 401)) return null;
      return { applied: [], pushed: [], errors: [e instanceof Error ? e.message : String(e)] };
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Fahrtende o. Ä.: Abgleich anstoßen (die Komponente Abgleich hört darauf). */
export function requestSync(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ANSTOSS));
}
