// Schnittstelle zum Server (Konto, Bestenliste, Admin). Solo braucht sie nie: ohne Netz bleibt alles lokal spielbar.
// Jede Änderung schickt die Kopfzeile X-Signatur (Schutz gegen fremde Seiten); Cookies setzt nur der Server.

export interface KontoUser {
  id: number;
  name: string;
  email: string;
  role: "spieler" | "admin";
  createdAt: number;
  statsImported: boolean;
}

export type NotifyKind = "turn" | "reminder" | "end" | "invite" | "weekly";
export interface Prefs {
  mail: Record<NotifyKind, boolean>;
  push: Record<NotifyKind, boolean>;
}

export interface KontoState {
  user: KontoUser | null;
  prefs?: Prefs;
  push?: number;
  mail?: boolean; // Mailversand eingerichtet
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, message: string, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function api<T = Record<string, unknown>>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "X-Signatur": "1", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Keine Verbindung zum Server. Solo-Fahrten gehen weiter offline.");
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    if (!res.ok) throw new ApiError(res.status, res.status === 404 ? "Der Server kennt diese Schnittstelle nicht (noch nicht aktualisiert?)." : `Serverfehler ${res.status}.`);
  }
  if (!res.ok) throw new ApiError(res.status, typeof data.error === "string" ? data.error : `Serverfehler ${res.status}.`, data);
  return data as T;
}

export const get = <T = Record<string, unknown>>(p: string) => api<T>("GET", p);
export const post = <T = Record<string, unknown>>(p: string, b: unknown = {}) => api<T>("POST", p, b);
export const put = <T = Record<string, unknown>>(p: string, b: unknown) => api<T>("PUT", p, b);
export const del = <T = Record<string, unknown>>(p: string) => api<T>("DELETE", p);

export const KIND_NAMES: Record<NotifyKind, string> = {
  turn: "Du bist dran",
  reminder: "Erinnerung vor Fristende",
  end: "Partie beendet / Ergebnis",
  invite: "Einladung erhalten",
  weekly: "Wochenrückblick",
};

/** Einträge der Bestenliste. */
export interface Entry {
  place: number;
  runId?: number;
  name: string;
  me: boolean;
  score: number;
  success?: boolean;
  status?: string;
  turns?: number;
  hits?: number;
  maxChain?: number;
  rank?: string;
  ship?: string;
  difficulty?: string;
  mission?: string;
  theater?: string;
  daily?: string | null;
  days?: number;
  wins?: number;
  seedFrei?: boolean; // 0.8.1: freie Fahrt mit selbst gewähltem Startwert
}

export function fmtDateTime(ms: number | null | undefined): string {
  if (!ms) return "–";
  return new Date(ms).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
}

export function fmtBytes(n: number): string {
  return n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`;
}
