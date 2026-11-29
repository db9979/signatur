// Benachrichtigungs-Einstellungen je Spieler (Abschnitt 6a): E-Mail und Push getrennt. Gespeichert als JSON am Konto;
// fehlende Schlüssel nehmen den Standard an, damit spätere Arten ohne Migration dazukommen.

export const NOTIFY_KINDS = ["turn", "reminder", "end", "invite", "weekly"] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];
export type Channel = "mail" | "push";

export const KIND_NAMES: Record<NotifyKind, string> = {
  turn: "Du bist dran",
  reminder: "Erinnerung vor Fristende",
  end: "Partie beendet / Ergebnis",
  invite: "Einladung erhalten",
  weekly: "Wochenrückblick",
};

export interface Prefs {
  mail: Record<NotifyKind, boolean>;
  push: Record<NotifyKind, boolean>;
}

export const DEFAULT_PREFS: Prefs = {
  mail: { turn: true, reminder: true, end: true, invite: true, weekly: true },
  push: { turn: true, reminder: true, end: false, invite: true, weekly: false },
};

export function parsePrefs(raw: string | null | undefined): Prefs {
  let p: Partial<Record<Channel, Partial<Record<NotifyKind, unknown>>>> = {};
  try {
    p = raw ? JSON.parse(raw) : {};
  } catch {
    p = {};
  }
  const pick = (ch: Channel) => Object.fromEntries(NOTIFY_KINDS.map((k) => [k, typeof p?.[ch]?.[k] === "boolean" ? (p[ch]?.[k] as boolean) : DEFAULT_PREFS[ch][k]])) as Record<NotifyKind, boolean>;
  return { mail: pick("mail"), push: pick("push") };
}

/** Teil-Update aus einer Anfrage: nur bekannte Schlüssel mit Wahrheitswerten. */
export function mergePrefs(cur: Prefs, input: unknown): Prefs {
  const next: Prefs = { mail: { ...cur.mail }, push: { ...cur.push } };
  if (!input || typeof input !== "object") return next;
  for (const ch of ["mail", "push"] as const) {
    const part = (input as Record<string, unknown>)[ch];
    if (!part || typeof part !== "object") continue;
    for (const k of NOTIFY_KINDS) {
      const v = (part as Record<string, unknown>)[k];
      if (typeof v === "boolean") next[ch][k] = v;
    }
  }
  return next;
}
