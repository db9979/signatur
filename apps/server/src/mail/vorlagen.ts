// Mailvorlagen. 0.5.0 verschickt: Bestätigung, Passwort-Rücksetzung, Wochenrückblick, Testmail. Vorbereitet für
// 0.6.0: „Du bist dran“, Erinnerung, Partie beendet, Einladung. Lagetext immer nur aus eigener Sicht.
import { render, zeitgruppe, type MailBlock, type RenderedMail } from "./layout.ts";

export interface Links {
  publicUrl: string;
  unsubscribe: string; // signierter Abmelde-Link
}

export type MailKind = "bestaetigung" | "reset" | "wochenrueckblick" | "test" | "turn" | "reminder" | "end" | "invite" | "hinweis";

function base(l: Links, kind: MailBlock["kind"], unsubscribeLabel: string, now: Date): Pick<MailBlock, "kind" | "unsubscribeUrl" | "unsubscribeLabel" | "publicUrl" | "meta"> {
  return { kind, unsubscribeUrl: l.unsubscribe, unsubscribeLabel: unsubscribeLabel, publicUrl: l.publicUrl, meta: [["ZEITGRUPPE", zeitgruppe(now)]] };
}

const ALL_OFF = "Keine Benachrichtigungen mehr per E-Mail (ein Klick, ohne Anmeldung)";

export function mailBestaetigung(name: string, url: string, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", ALL_OFF, now);
  b.meta.push(["AN", `KPT ${name.toUpperCase()}`], ["VON", "HAFENKOMMANDO"]);
  return render(
    {
      ...b,
      preheader: "Bestätige deine Anschrift, dann bist du in der Mannschaftsliste.",
      headline: "Anmeldung an Bord bestätigen",
      paragraphs: [`Kapitän ${name}, deine Meldung ist eingegangen.`, "Bestätige diese Anschrift mit dem Knopf. Erst dann kannst du dich anmelden und Fahrten für die Bestenliste einreichen."],
      button: { label: "Anschrift bestätigen", url },
      after: ["Der Link gilt 48 Stunden. Hast du dich nicht angemeldet, ignoriere diese Meldung – ohne Bestätigung wird kein Konto aktiv."],
    },
    "FUNKSPRUCH · Hafenkommando · Anmeldung bestätigen",
  );
}

export function mailReset(name: string, url: string, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", ALL_OFF, now);
  b.meta.push(["AN", `KPT ${name.toUpperCase()}`], ["VON", "HAFENKOMMANDO"], ["DRINGLICHKEIT", "SOFORT"]);
  return render(
    {
      ...b,
      preheader: "Neues Passwort setzen – der Link gilt eine Stunde.",
      headline: "Neuer Schlüssel für die Kajüte",
      paragraphs: [`Kapitän ${name}, für dein Konto wurde ein neues Passwort angefordert.`, "Mit dem Knopf setzt du ein neues Passwort. Danach sind alle bisherigen Anmeldungen abgemeldet."],
      button: { label: "Neues Passwort setzen", url },
      after: ["Der Link gilt eine Stunde und nur einmal. Hast du nichts angefordert, ignoriere diese Meldung; dein Passwort bleibt unverändert."],
    },
    "FUNKSPRUCH · Hafenkommando · Neues Passwort",
  );
}

export interface WeeklyData {
  week: string; // z. B. „KW 48 · 23.–29.11.“
  dailies: { date: string; place: number | null; of: number; score: number; success: boolean }[];
  awards: { name: string; text: string }[];
  runs: number; // eingereichte Fahrten der Woche
  weekPlace: number | null; // Platz in der Wochenwertung
  weekOf: number;
}

function fmtDay(date: string): string {
  const [y, m, d] = date.split("-");
  const wd = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(`${y}-${m}-${d}T12:00:00Z`).getUTCDay()];
  return `${wd} ${d}.${m}.`;
}

export function mailWochenrueckblick(name: string, w: WeeklyData, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "LAGEMELDUNG", "Wochenrückblick abbestellen (ein Klick, ohne Anmeldung)", now);
  b.meta.push(["AN", `KPT ${name.toUpperCase()}`], ["BETREFF", w.week.toUpperCase()]);
  const items: [string, string][] = w.dailies.map((d) => [`Tagesfahrt ${fmtDay(d.date)} · ${d.success ? "erfüllt" : "gescheitert"}`, d.place ? `Platz ${d.place} von ${d.of} · ${d.score} P.` : `${d.score} P.`]);
  const paras = [
    `Kapitän ${name}, hier die Lage deiner Woche.`,
    w.weekPlace ? `In der Wochenwertung der Tagesfahrten liegst du auf Platz ${w.weekPlace} von ${w.weekOf}.` : w.dailies.length ? "Für die Wochenwertung zählen nur erste Versuche der Tagesfahrt." : "Diese Woche keine Tagesfahrt eingereicht – die See wartet.",
    `Eingereichte Fahrten: ${w.runs}.`,
  ];
  if (w.awards.length) paras.push(`Neue Auszeichnungen: ${w.awards.map((a) => a.name).join(", ")}.`);
  return render(
    {
      ...b,
      preheader: w.weekPlace ? `Wochenwertung: Platz ${w.weekPlace} von ${w.weekOf}.` : "Deine Woche auf See in einer Meldung.",
      headline: "Wochenrückblick",
      paragraphs: paras,
      rows: items.length ? { title: "TAGESFAHRTEN", items } : w.awards.length ? { title: "AUSZEICHNUNGEN", items: w.awards.map((a) => [a.name, "neu"]) } : undefined,
      button: { label: "Zur Bestenliste", url: `${l.publicUrl}/bestenliste` },
    },
    `LAGEMELDUNG · ${w.week} · Wochenrückblick`,
  );
}

export function mailTest(l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", ALL_OFF, now);
  b.meta.push(["VON", "FUNKRAUM"], ["PRÜFUNG", "VERBINDUNG"]);
  return render(
    {
      ...b,
      preheader: "Prüfung der Funkverbindung – kein Handlungsbedarf.",
      headline: "Funkprobe",
      paragraphs: ["Diese Meldung prüft die Verbindung zum Mailserver. Kommt sie an, ist der Versand eingerichtet.", "Kein Handlungsbedarf."],
      button: { label: "Signatur öffnen", url: l.publicUrl },
    },
    "FUNKSPRUCH · Funkprobe · Verbindung steht",
  );
}

/** Hinweis an ein bestehendes Konto (z. B. erneute Registrierung mit derselben Anschrift). */
export function mailHinweis(name: string, text: string, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", ALL_OFF, now);
  b.meta.push(["AN", `KPT ${name.toUpperCase()}`], ["VON", "HAFENKOMMANDO"]);
  return render({ ...b, preheader: text, headline: "Meldung vom Hafenkommando", paragraphs: [text], button: { label: "Zur Anmeldung", url: `${l.publicUrl}/anmelden` } }, "FUNKSPRUCH · Hafenkommando · Hinweis");
}

// ——— Vorlagen für 0.6.0 (Briefwechsel) ———

export interface TurnInfo {
  matchId: number;
  turn: number;
  ship: string; // eigenes Schiff bzw. „Küste“
  theater: string;
  lage: string; // kurzer Lagetext aus eigener Sicht (nie Gegnerwissen)
  due: string; // Fristende, lesbar
  opponent: string;
  mit?: boolean; // 0.8.0 Gemeinsam: „mit Kapitän …“ statt „gegen“
}

const mitGegen = (mit?: boolean) => (mit ? "mit" : "gegen");

export function mailDran(name: string, t: TurnInfo, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", "„Du bist dran“-Mails abbestellen (ein Klick, ohne Anmeldung)", now);
  b.meta.push(["ZUG", String(t.turn)], ["SCHIFF", t.ship.toUpperCase()], ["SEEGEBIET", t.theater.toUpperCase()]);
  return render(
    {
      ...b,
      preheader: `Zug ${t.turn}: Ihr Befehl wird erwartet. Frist bis ${t.due}.`,
      headline: "Ihr Befehl wird erwartet",
      paragraphs: [`Kapitän ${name}, die Partie ${mitGegen(t.mit)} ${t.opponent} wartet auf deinen Zug.`, t.lage, `Frist bis ${t.due}. Läuft sie ab, wird der Zug für dich gegeben.`],
      button: { label: "Zum Befehl", url: `${l.publicUrl}/partie/${t.matchId}` },
    },
    `FUNKSPRUCH · Zug ${t.turn} · Ihr Befehl wird erwartet`,
  );
}

export function mailErinnerung(name: string, t: TurnInfo, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", "Erinnerungen abbestellen (ein Klick, ohne Anmeldung)", now);
  b.meta.push(["ZUG", String(t.turn)], ["DRINGLICHKEIT", "HOCH"]);
  return render(
    {
      ...b,
      preheader: `Noch zwei Stunden bis Fristende (Zug ${t.turn}).`,
      headline: "Frist läuft ab",
      paragraphs: [`Kapitän ${name}, für Zug ${t.turn} ${mitGegen(t.mit)} ${t.opponent} fehlt noch dein Befehl.`, `Fristende ${t.due}. Danach wird der Zug automatisch gegeben.`],
      button: { label: "Zum Befehl", url: `${l.publicUrl}/partie/${t.matchId}` },
    },
    `FUNKSPRUCH · Zug ${t.turn} · Frist läuft ab`,
  );
}

export function mailEnde(name: string, m: { matchId: number; result: string; opponent: string; summary: string; mit?: boolean }, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "LAGEMELDUNG", "Ergebnis-Mails abbestellen (ein Klick, ohne Anmeldung)", now);
  b.meta.push(["PARTIE", `#${m.matchId}`], ["ERGEBNIS", m.result.toUpperCase()]);
  return render(
    {
      ...b,
      preheader: `${m.result} – die Partie ${mitGegen(m.mit)} ${m.opponent} ist beendet.`,
      headline: m.result,
      paragraphs: [`Kapitän ${name}, die Partie ${mitGegen(m.mit)} ${m.opponent} ist beendet.`, m.summary],
      button: { label: "Zur Nachbesprechung", url: `${l.publicUrl}/partie/${m.matchId}` },
    },
    `LAGEMELDUNG · Partie beendet · ${m.result}`,
  );
}

export function mailEinladung(name: string, i: { from: string; mode: string; code: string; days: number; gemeinsam?: boolean }, l: Links, now = new Date()): RenderedMail {
  const b = base(l, "FUNKSPRUCH", "Einladungs-Mails abbestellen (ein Klick, ohne Anmeldung)", now);
  b.meta.push(["VON", `KPT ${i.from.toUpperCase()}`], ["CODE", i.code]);
  return render(
    {
      ...b,
      preheader: i.gemeinsam ? `${i.from} sucht einen Partner: ${i.mode}.` : `${i.from} fordert dich heraus: ${i.mode}.`,
      headline: i.gemeinsam ? "Einladung zur gemeinsamen Fahrt" : "Herausforderung erhalten",
      paragraphs: [`Kapitän ${name}, ${i.from} lädt dich zu einer Partie ein: ${i.mode}.`, `Code ${i.code}, gültig ${i.days} Tage.`],
      button: { label: "Einladung ansehen", url: `${l.publicUrl}/einladung/${i.code}` },
    },
    i.gemeinsam ? `FUNKSPRUCH · Einladung von ${i.from}` : `FUNKSPRUCH · Herausforderung von ${i.from}`,
  );
}
