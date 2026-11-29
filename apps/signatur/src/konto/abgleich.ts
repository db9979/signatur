// Spielstand-Abgleich über das Konto (Vorlage Spielerlebnis, Abschnitt 6). Der Server hält je Konto eine generische,
// versionierte Schlüssel-Werte-Ablage; hier steht, welcher Browser-Speicher zu welchem Schlüssel gehört und wie ein
// Konflikt (beide Seiten geändert) gelöst wird:
//   vereinigen – Ergebnislisten und Tagesfahrten: beide Seiten zusammen, ohne Duplikate
//   neuer      – Einstellungen (und künftige Daten wie die Laufbahn): der neuere Stand gewinnt still
//   frage      – laufende Fahrt und Feldzug: Rückfrage „Stand von Gerät X übernehmen?“ (der neuere ist vorgeschlagen)
// Offline läuft alles lokal weiter; Änderungen werden am Inhalt erkannt (Prüfsumme) und beim nächsten Abgleich
// geschickt. Die Engine ist frei von React und Browser-Globals (Speicher, Netz, Rückfrage werden hereingereicht).

export type Merge = "vereinigen" | "neuer" | "frage";

export interface SyncKey {
  key: string; // Schlüssel am Server
  storage: string; // Schlüssel im localStorage
  merge: Merge;
  label: string; // für die Rückfrage
  union?: (local: unknown, remote: unknown) => unknown;
}

/** Ergebnisliste: nach Kennung vereinigen, nach Zeit sortiert, höchstens 400. */
export function unionById(local: unknown, remote: unknown): unknown {
  const all = new Map<string, { id: string; at?: number }>();
  for (const list of [remote, local]) if (Array.isArray(list)) for (const x of list) if (x && typeof x.id === "string" && !all.has(x.id)) all.set(x.id, x);
  return [...all.values()].sort((a, b) => (a.at ?? 0) - (b.at ?? 0)).slice(-400);
}

/** Objekt je Schlüssel (z. B. Tagesfahrten je Datum) vereinigen; bei gleichem Schlüssel bleibt der eigene Eintrag. */
export function unionObject(local: unknown, remote: unknown): unknown {
  const o = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  return { ...o(remote), ...o(local) };
}

export const SYNC_KEYS: SyncKey[] = [
  { key: "fahrt", storage: "signatur.stand.v1", merge: "frage", label: "laufende Fahrt" },
  { key: "feldzug", storage: "signatur.feldzug.v1", merge: "frage", label: "Feldzug" },
  { key: "ergebnisse", storage: "signatur.ergebnisse.v1", merge: "vereinigen", label: "Fahrtergebnisse und Auszeichnungen", union: unionById },
  { key: "tagesfahrten", storage: "signatur.tagesfahrt.v1", merge: "vereinigen", label: "Tagesfahrten", union: unionObject },
  { key: "einstellungen", storage: "signatur.einstellungen.v1", merge: "neuer", label: "Einstellungen" },
];

/** Weitere Daten anmelden (z. B. die Laufbahn): der Server braucht dafür keine Änderung. */
export function registerSyncKey(k: SyncKey): void {
  if (!/^[a-z][a-z0-9._-]{0,63}$/.test(k.key)) throw new Error(`Ungültiger Abgleich-Schlüssel ${k.key}`);
  const i = SYNC_KEYS.findIndex((x) => x.key === k.key);
  if (i >= 0) SYNC_KEYS[i] = k;
  else SYNC_KEYS.push(k);
}

export interface RemoteMeta {
  key: string;
  rev: number;
  changedAt: number;
  device: string;
  deviceName: string;
}
export interface RemoteItem extends RemoteMeta {
  value: unknown;
}
export type PutResult = { key: string; ok: true; rev: number } | { key: string; ok: false; conflict: RemoteItem | null; error?: string };

export interface Question {
  key: string;
  label: string;
  deviceName: string; // Gerät mit dem anderen Stand
  remoteAt: number;
  localAt: number;
  remoteNewer: boolean;
  remoteEmpty: boolean; // dort beendet/gelöscht
}

export interface SyncIO {
  get(storageKey: string): string | null;
  set(storageKey: string, raw: string | null): void;
  now(): number;
  fetchMeta(): Promise<RemoteMeta[]>;
  fetchValues(keys: string[]): Promise<RemoteItem[]>;
  put(items: { key: string; value: unknown; baseRev: number; changedAt: number }[]): Promise<PutResult[]>;
  ask(q: Question): Promise<boolean>; // true: Stand des anderen Geräts übernehmen
}

interface Entry {
  rev: number; // zuletzt abgeglichene Revision
  hash: string; // Prüfsumme des zuletzt abgeglichenen Werts
  dirtyAt?: number; // seit wann lokal geändert
}
export interface Meta {
  user: number;
  keys: Record<string, Entry>;
  last?: number; // letzter erfolgreicher Abgleich
}

/** FNV-1a über den rohen JSON-Text (reicht, um Änderungen zu erkennen). */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${s.length}:${(h >>> 0).toString(36)}`;
}

const NULL = "null";
const EMPTY = hash(NULL);
const entry = (m: Meta, k: string): Entry => (m.keys[k] ??= { rev: 0, hash: EMPTY });
const rawOf = (io: SyncIO, k: SyncKey) => io.get(k.storage) ?? NULL;
const parse = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Lokale Änderungen mit Zeitpunkt vormerken (läuft auch offline, z. B. alle paar Sekunden). */
export function noteChanges(io: SyncIO, m: Meta): void {
  for (const k of SYNC_KEYS) {
    const e = entry(m, k.key);
    const dirty = hash(rawOf(io, k)) !== e.hash;
    if (dirty && e.dirtyAt === undefined) e.dirtyAt = io.now();
    if (!dirty) delete e.dirtyAt;
  }
}

export interface SyncReport {
  applied: string[]; // lokal übernommene Schlüssel (die App liest diese Stände neu)
  pushed: string[];
  errors: string[];
}

function apply(io: SyncIO, m: Meta, k: SyncKey, item: RemoteItem, out: SyncReport): void {
  const raw = item.value === null || item.value === undefined ? null : JSON.stringify(item.value);
  io.set(k.storage, raw);
  m.keys[k.key] = { rev: item.rev, hash: hash(raw ?? NULL) };
  out.applied.push(k.key);
}

/** Ein vollständiger Abgleich: Metadaten holen, nötige Werte laden, Konflikte lösen, eigene Änderungen schicken. */
export async function syncOnce(io: SyncIO, m: Meta): Promise<SyncReport> {
  const out: SyncReport = { applied: [], pushed: [], errors: [] };
  for (let round = 0; round < 3; round++) {
    noteChanges(io, m);
    const metas = new Map((await io.fetchMeta()).map((x) => [x.key, x]));
    const need = SYNC_KEYS.filter((k) => {
      const r = metas.get(k.key);
      return r && r.rev !== entry(m, k.key).rev;
    }).map((k) => k.key);
    const values = new Map((need.length ? await io.fetchValues(need) : []).map((x) => [x.key, x]));
    const toPut: { k: SyncKey; raw: string; baseRev: number }[] = [];

    for (const k of SYNC_KEYS) {
      const e = entry(m, k.key);
      const localRaw = rawOf(io, k);
      const dirty = hash(localRaw) !== e.hash;
      const remote = values.get(k.key);
      const remoteRev = metas.get(k.key)?.rev ?? 0;
      if (remoteRev === e.rev) {
        if (dirty) toPut.push({ k, raw: localRaw, baseRev: e.rev });
        continue;
      }
      if (!remote) {
        // Am Server gelöscht (oder neues Konto): eigenen Stand wieder hinlegen
        e.rev = 0;
        if (localRaw !== NULL) toPut.push({ k, raw: localRaw, baseRev: 0 });
        else e.hash = EMPTY;
        continue;
      }
      if (!dirty) {
        apply(io, m, k, remote, out);
        continue;
      }
      // Beide Seiten geändert
      const remoteRaw = remote.value === null || remote.value === undefined ? NULL : JSON.stringify(remote.value);
      if (remoteRaw === localRaw) {
        m.keys[k.key] = { rev: remote.rev, hash: hash(localRaw) };
        continue;
      }
      const localAt = e.dirtyAt ?? io.now();
      if (k.merge === "vereinigen" && k.union) {
        const merged = JSON.stringify(k.union(parse(localRaw), remote.value));
        io.set(k.storage, merged);
        if (merged !== localRaw) out.applied.push(k.key);
        toPut.push({ k, raw: merged, baseRev: remote.rev });
        continue;
      }
      // Erster Abgleich dieses Geräts mit dem Konto: der Stand des Kontos geht vor (frische Standard-Einstellungen
      // sollen die gespeicherten nicht überschreiben)
      let takeRemote = m.last === undefined && e.rev === 0 ? true : remote.changedAt > localAt;
      if (k.merge === "frage") {
        takeRemote = await io.ask({ key: k.key, label: k.label, deviceName: remote.deviceName || "anderes Gerät", remoteAt: remote.changedAt, localAt, remoteNewer: remote.changedAt > localAt, remoteEmpty: remoteRaw === NULL });
      }
      if (takeRemote) apply(io, m, k, remote, out);
      else toPut.push({ k, raw: localRaw, baseRev: remote.rev });
    }

    if (!toPut.length) break;
    const results = await io.put(toPut.map((p) => ({ key: p.k.key, value: parse(p.raw), baseRev: p.baseRev, changedAt: entry(m, p.k.key).dirtyAt ?? io.now() })));
    let conflict = false;
    for (const r of results) {
      const p = toPut.find((x) => x.k.key === r.key);
      if (!p) continue;
      if (r.ok) {
        m.keys[r.key] = { rev: r.rev, hash: hash(p.raw) };
        out.pushed.push(r.key);
      } else if (r.conflict || !r.error) conflict = true; // inzwischen von einem anderen Gerät geändert: neue Runde
      else out.errors.push(`${p.k.label}: ${r.error}`);
    }
    if (!conflict) break;
  }
  m.last = io.now();
  return out;
}
