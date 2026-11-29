// Datenbank: SQLite über das eingebaute node:sqlite, eine Datei im Volume. Migrationen sind fortlaufend nummeriert;
// eine einmal ausgelieferte Migration wird nie geändert, nur neue angehängt.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type DB = DatabaseSync;

const MIGRATIONS: string[] = [
  // 1 · 0.5.0: Konten, Sitzungen, Einladungscodes, Einstellungen, Push, Fahrten, Freunde, Mailprotokoll
  `
  CREATE TABLE invites (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    max_uses INTEGER NOT NULL,
    uses INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER,
    disabled INTEGER NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT '',
    created_by INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    pw_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'spieler' CHECK (role IN ('spieler','admin')),
    status TEXT NOT NULL DEFAULT 'unbestaetigt' CHECK (status IN ('unbestaetigt','aktiv','gesperrt')),
    invite_id INTEGER REFERENCES invites(id) ON DELETE SET NULL,
    prefs TEXT NOT NULL DEFAULT '{}',
    stats TEXT,
    stats_at INTEGER,
    created_at INTEGER NOT NULL,
    confirmed_at INTEGER,
    last_login INTEGER
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);
  CREATE TABLE tokens (
    hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('bestaetigen','reset')),
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
  CREATE TABLE push_subs (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_ok INTEGER,
    failures INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE runs (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    rules_version INTEGER NOT NULL,
    app_version TEXT NOT NULL DEFAULT '',
    seed TEXT NOT NULL,
    daily TEXT,
    week TEXT NOT NULL,
    ship TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    mission TEXT NOT NULL,
    theater TEXT NOT NULL,
    equipment TEXT NOT NULL,
    orders TEXT NOT NULL,
    digest TEXT NOT NULL,
    status TEXT NOT NULL,
    success INTEGER NOT NULL,
    score INTEGER NOT NULL,
    turns INTEGER NOT NULL,
    hits INTEGER NOT NULL,
    max_chain INTEGER NOT NULL,
    rank TEXT NOT NULL,
    first_daily INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX runs_daily ON runs(daily, first_daily, hidden);
  CREATE INDEX runs_user ON runs(user_id);
  CREATE UNIQUE INDEX runs_digest ON runs(user_id, digest);
  CREATE TABLE user_awards (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    award TEXT NOT NULL,
    run_id INTEGER REFERENCES runs(id) ON DELETE SET NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (user_id, award)
  );
  CREATE TABLE friends (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('angefragt','angenommen')),
    via TEXT NOT NULL DEFAULT 'name',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, friend_id)
  );
  CREATE TABLE mail_log (
    id INTEGER PRIMARY KEY,
    at INTEGER NOT NULL,
    user_id INTEGER,
    to_addr TEXT NOT NULL,
    kind TEXT NOT NULL,
    subject TEXT NOT NULL,
    ok INTEGER NOT NULL,
    error TEXT
  );
  CREATE TABLE kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `,
  // 2 · Vorbereitung 0.6.0 (Briefwechsel): Partien, Teilnehmer, abgegebene Befehle je Zug. In 0.5.0 noch unbenutzt.
  `
  CREATE TABLE matches (
    id INTEGER PRIMARY KEY,
    kind TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'offen',
    rules_version INTEGER NOT NULL,
    seed TEXT NOT NULL,
    config TEXT NOT NULL DEFAULT '{}',
    invite_code TEXT UNIQUE,
    invite_expires INTEGER,
    deadline_hours INTEGER NOT NULL DEFAULT 24,
    turn INTEGER NOT NULL DEFAULT 0,
    turn_due INTEGER,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE match_players (
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    missed INTEGER NOT NULL DEFAULT 0,
    reminded_turn INTEGER,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (match_id, user_id)
  );
  CREATE TABLE match_orders (
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    turn INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    orders TEXT NOT NULL,
    auto INTEGER NOT NULL DEFAULT 0,
    at INTEGER NOT NULL,
    PRIMARY KEY (match_id, turn, user_id)
  );
  `,
  // 3 · 0.6.0: Spielstand-Abgleich (versionierte Schlüssel-Werte-Ablage je Konto) und anonyme Spieldaten (ohne
  // Personenbezug: keine Konto-ID, keine IP, kein Seed, keine Befehle; Datum nur als Tag).
  `
  CREATE TABLE sync_items (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    size INTEGER NOT NULL,
    rev INTEGER NOT NULL,
    changed_at INTEGER NOT NULL,
    device TEXT NOT NULL,
    device_name TEXT NOT NULL DEFAULT '',
    stored_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, key)
  );
  CREATE TABLE play_stats (
    id INTEGER PRIMARY KEY,
    day TEXT NOT NULL,
    app_version TEXT NOT NULL,
    rules_version INTEGER NOT NULL,
    mode TEXT NOT NULL,
    ship TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    mission TEXT NOT NULL,
    theater TEXT NOT NULL,
    status TEXT NOT NULL,
    success INTEGER NOT NULL,
    aborted INTEGER NOT NULL,
    turns INTEGER NOT NULL,
    max_chain INTEGER NOT NULL,
    score INTEGER NOT NULL
  );
  CREATE INDEX play_stats_day ON play_stats(day);
  `,
  // 4 · 0.6.0: eingereichte Fahrten mit Spielart (normal/schnell, eigene Bestenliste „Schnell“) und Ereignissen
  // (zum Nachspielen nötig).
  `
  ALTER TABLE runs ADD COLUMN mode TEXT NOT NULL DEFAULT 'normal';
  ALTER TABLE runs ADD COLUMN ereignisse INTEGER NOT NULL DEFAULT 0;
  `,
  // 5 · 0.7.0: Briefwechsel „Jäger gegen Gejagten“. Partiestand (wahre Lage, nie direkt ausgeliefert), Ausgang,
  // Revanche, eingeladener Gegner; je Spieler Ergebnis und Punkte (Bestenlisten „Jäger“/„Gejagter“).
  `
  ALTER TABLE matches ADD COLUMN state TEXT;
  ALTER TABLE matches ADD COLUMN phase TEXT NOT NULL DEFAULT 'einladung';
  ALTER TABLE matches ADD COLUMN step INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE matches ADD COLUMN winner_role TEXT;
  ALTER TABLE matches ADD COLUMN end_reason TEXT;
  ALTER TABLE matches ADD COLUMN finished_at INTEGER;
  ALTER TABLE matches ADD COLUMN rematch_of INTEGER;
  ALTER TABLE matches ADD COLUMN rematch_id INTEGER;
  ALTER TABLE matches ADD COLUMN invited_user INTEGER REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE matches ADD COLUMN creator_role TEXT;
  ALTER TABLE match_players ADD COLUMN result TEXT;
  ALTER TABLE match_players ADD COLUMN score INTEGER;
  CREATE INDEX matches_status ON matches(status, turn_due);
  CREATE INDEX match_players_user ON match_players(user_id);
  `,
  // 6 · 0.8.0: Partie-Arten „ujagd“ (U-Boot gegen U-Jäger) und „gemeinsam“ (Gemeinsam gegen die KI) – Art in der
  // Konfiguration nachtragen, Bestenlisten je Art; Nachrichten zwischen Partnern (gefilterter Text, melden, entfernen).
  `
  UPDATE matches SET config = json_set(config, '$.art', kind) WHERE json_extract(config, '$.art') IS NULL;
  CREATE INDEX matches_kind ON matches(kind, status);
  CREATE TABLE match_messages (
    id INTEGER PRIMARY KEY,
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    turn INTEGER NOT NULL DEFAULT 0,
    vorlage TEXT,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    report_status TEXT,
    reported_at INTEGER,
    reported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    hidden INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX match_messages_match ON match_messages(match_id, id);
  CREATE INDEX match_messages_report ON match_messages(report_status, reported_at);
  `,
  // 7 · 0.8.1: Härtung und Betrieb. Verpasste Schritte nur einmal je Schritt zählen; Fingerabdruck global prüfen;
  // Start-Token der Tagesfahrt und Kennzeichen „Startwert frei gewählt“ (freie Fahrten); Fehlerberichte der App
  // (ohne Personenbezug); Bestätigungszeitpunkt für früher über „Passwort neu“ freigeschaltete Konten nachtragen.
  `
  ALTER TABLE match_players ADD COLUMN missed_step INTEGER;
  CREATE INDEX runs_digest_all ON runs(digest);
  ALTER TABLE runs ADD COLUMN seed_frei INTEGER NOT NULL DEFAULT 0;
  UPDATE runs SET seed_frei = 1 WHERE daily IS NULL;
  CREATE TABLE start_tokens (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('tages')),
    day TEXT NOT NULL,
    seed TEXT NOT NULL,
    issued_at INTEGER NOT NULL,
    first INTEGER NOT NULL DEFAULT 0,
    run_id INTEGER REFERENCES runs(id) ON DELETE SET NULL
  );
  CREATE INDEX start_tokens_user ON start_tokens(user_id, kind, day);
  CREATE TABLE fehler (
    id INTEGER PRIMARY KEY,
    sig TEXT NOT NULL UNIQUE,
    message TEXT NOT NULL,
    stack TEXT NOT NULL DEFAULT '',
    quelle TEXT NOT NULL,
    version TEXT NOT NULL,
    screen TEXT NOT NULL DEFAULT '',
    geraet TEXT NOT NULL DEFAULT '',
    count INTEGER NOT NULL DEFAULT 1,
    first_at INTEGER NOT NULL,
    last_at INTEGER NOT NULL,
    erledigt_at INTEGER
  );
  CREATE INDEX fehler_last ON fehler(last_at);
  UPDATE users SET confirmed_at = COALESCE(last_login, created_at) WHERE confirmed_at IS NULL AND status != 'unbestaetigt' AND (status = 'aktiv' OR last_login IS NOT NULL);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export function openDb(file: string): DB {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
  migrate(db);
  return db;
}

export function migrate(db: DB, bis = MIGRATIONS.length): number {
  const cur = Number((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version);
  for (let v = cur; v < bis; v++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[v] as string);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return MIGRATIONS.length;
}

/** Kleine Schlüsselablage (SMTP, letzte Sicherung, letzter Wochenlauf). */
export function kvGet(db: DB, key: string): string | null {
  const r = db.prepare("SELECT value FROM kv WHERE key = ?").get(key) as { value: string } | undefined;
  return r ? r.value : null;
}

export function kvSet(db: DB, key: string, value: string): void {
  db.prepare("INSERT INTO kv(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, value);
}

export function tx<T>(db: DB, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
