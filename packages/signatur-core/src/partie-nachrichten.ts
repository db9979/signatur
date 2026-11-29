// Nachrichten zwischen Partnern in „Gemeinsam gegen die KI“ (VORLAGE-MEHRSPIELER 5, 7, 9.5): kurze Vorlagen plus
// Freitext (höchstens 200 Zeichen). Der Server kürzt und filtert jeden Text; angezeigt wird er nur als Text.
import { PARTIE } from "./partie-regeln.ts";

export type NachrichtVorlage = "still" | "stoere" | "fla" | "komme" | "abstand" | "kontakt" | "warte" | "link";

export const NACHRICHT_VORLAGEN: Record<NachrichtVorlage, { text: string; peilung: boolean }> = {
  still: { text: "Gehe still", peilung: false },
  stoere: { text: "Störe Radar", peilung: true },
  fla: { text: "Brauche Fla-Schutz", peilung: false },
  komme: { text: "Komme zu dir", peilung: false },
  abstand: { text: "Halte Abstand", peilung: false },
  kontakt: { text: "Kontakt in Peilung", peilung: true },
  warte: { text: "Warte auf dich", peilung: false },
  link: { text: "Datenlink an?", peilung: false },
};

/** Text einer Vorlage, z. B. „Störe Radar 030“. */
export function vorlageText(v: NachrichtVorlage, peilung?: number | null): string {
  const t = NACHRICHT_VORLAGEN[v];
  if (!t.peilung || peilung === undefined || peilung === null) return t.text;
  return `${t.text} ${String(Math.round(((peilung % 360) + 360) % 360)).padStart(3, "0")}`;
}

/** Wörter, die der Filter verdeckt (klein; Wortanfänge, Umlaute wie geschrieben). */
const SPERRWOERTER = ["arschloch", "fick", "fotze", "hurensohn", "wichser", "nazi", "spast", "missgeburt", "schlampe", "neger", "kanake", "idiot", "vollidiot", "bastard"];

export interface Gefiltert {
  text: string;
  geaendert: boolean; // gekürzt oder gefiltert
}

/** Freitext prüfen: Steuerzeichen und unsichtbare Zeichen raus, Leerraum zusammenfassen, Links und Adressen entfernen,
 *  Sperrwörter verdecken, auf 200 Zeichen kürzen. Leerer Text = nicht senden. */
export function filtereNachricht(roh: string): Gefiltert {
  let t = roh.normalize("NFC");
  const vorher = t;
  // eslint-disable-next-line no-control-regex
  t = t.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, " ");
  t = t.replace(/\s+/g, " ").trim();
  t = t.replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[Link entfernt]");
  t = t.replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "[Adresse entfernt]");
  t = t.replace(/\b[\w-]+\.(?:de|com|org|net|io|ru|xyz|info|eu)\b(?:\/\S*)?/gi, "[Link entfernt]");
  t = t.replace(/[\p{L}]+/gu, (w) => (SPERRWOERTER.some((s) => w.toLowerCase().startsWith(s)) ? "*".repeat(Math.min(w.length, 8)) : w));
  const max = PARTIE.gemeinsam.nachricht;
  if ([...t].length > max) t = [...t].slice(0, max - 1).join("").trimEnd() + "…";
  return { text: t, geaendert: t !== vorher };
}
