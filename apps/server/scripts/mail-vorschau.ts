// Schreibt HTML- und Textvorschauen aller Mailvorlagen in einen Ordner.
// Aufruf: npm run mails -w @signatur/server -- [Ordner]   (Standard: .screens/mails im Repo)
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { mailBestaetigung, mailDran, mailEinladung, mailEnde, mailErinnerung, mailReset, mailTest, mailWochenrueckblick } from "../src/mail/vorlagen.ts";

const out = process.argv[2] ?? new URL("../../../.screens/mails/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const base = "https://signatur.metaluna9.i234.me";
const L = (a: string) => ({ publicUrl: base, unsubscribe: `${base}/api/abmelden?u=12&a=${a}&s=Beispielsignatur0000000000000000` });
const now = new Date("2026-11-29T18:42:00Z");
const turn = { matchId: 31, turn: 7, ship: "Korvette Möwe", theater: "Skarvfjord", lage: "Lage aus eigener Sicht: Funkstille seit Zug 5, Kette der Küstenwache zuletzt 2, Peilung 040 unsicher. Nebel zieht auf.", due: "Mo 30.11., 20:42", opponent: "Kapitän Bert" };
const mails = {
  "mail-bestaetigung": mailBestaetigung("Anna", `${base}/bestaetigen?t=Beispiel`, L("alle"), now),
  "mail-reset": mailReset("Anna", `${base}/passwort-neu?t=Beispiel`, L("alle"), now),
  "mail-wochenrueckblick": mailWochenrueckblick(
    "Anna",
    {
      week: "KW 48 · 23.11.–29.11.",
      dailies: [
        { date: "2026-11-24", place: 3, of: 11, score: 612, success: true },
        { date: "2026-11-26", place: 7, of: 12, score: 240, success: false },
        { date: "2026-11-29", place: 1, of: 9, score: 805, success: true },
      ],
      awards: [{ name: "Schatten", text: "Auftrag erfüllt, nie über Kette 1" }, { name: "Nachtfahrt", text: "" }],
      runs: 6,
      weekPlace: 2,
      weekOf: 14,
    },
    L("weekly"),
    now,
  ),
  "mail-du-bist-dran": mailDran("Anna", turn, L("turn"), now),
  "mail-erinnerung": mailErinnerung("Anna", turn, L("reminder"), now),
  "mail-partie-beendet": mailEnde("Anna", { matchId: 31, result: "Durchbruch", opponent: "Kapitän Bert", summary: "Der Fjord liegt hinter dir; zwei Treffer eingesteckt, Kette höchstens 3." }, L("end"), now),
  "mail-einladung": mailEinladung("Anna", { from: "Bert", mode: "Jäger gegen Gejagten", code: "K7Q2PX", days: 7 }, L("invite"), now),
  "mail-testmail": mailTest(L("alle"), now),
};
for (const [name, m] of Object.entries(mails)) {
  writeFileSync(join(out, `${name}.html`), m.html);
  writeFileSync(join(out, `${name}.txt`), `Betreff: ${m.subject}\n\n${m.text}\n`);
}
console.log(`${Object.keys(mails).length} Mailvorschauen in ${out}`);
