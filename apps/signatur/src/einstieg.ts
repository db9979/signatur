// Einstieg: Bildschirm aus der Adresse (Links aus Mails und Push) und Titel je Bildschirm (für Verlauf und Zurück).
import { loadGame } from "./store.ts";
import type { MailLinkInfo } from "./screens/KontoScreen.tsx";
import type { PartienZiel } from "./screens/PartienScreen.tsx";

export type Screen = "partien" | "laufbahn" | "start" | "brief" | "equip" | "play" | "debrief" | "werft" | "feldzug-ausruestung" | "auszeichnungen" | "konto" | "bestenliste" | "fahrt-ansicht" | "admin";

/** Einstieg über einen Link aus einer Mail (/bestaetigen?t=…, /passwort-neu?t=…, /bestenliste, /anmelden). */
export function entryFromUrl(): { screen: Screen; link: MailLinkInfo; partie?: PartienZiel } {
  if (typeof location === "undefined") return { screen: "start", link: null };
  const path = location.pathname.replace(/\/+$/, "");
  const t = new URLSearchParams(location.search).get("t");
  let r: { screen: Screen; link: MailLinkInfo; partie?: PartienZiel } = { screen: "start", link: null };
  // 0.7.0: Partien aus Mail und Push (/partie/12, /einladung/K7Q2PX, /partien)
  const pm = /^\/partie\/(\d{1,9})$/.exec(path);
  const em = /^\/einladung\/([A-Za-z0-9]{6})$/.exec(path);
  if (pm) r = { screen: "partien", link: null, partie: { art: "partie", id: Number(pm[1]) } };
  else if (em) r = { screen: "partien", link: null, partie: { art: "einladung", code: (em[1] as string).toUpperCase() } };
  else if (path === "/partien") r = { screen: "partien", link: null, partie: { art: "liste" } };
  if ((path === "/bestaetigen" || path === "/passwort-neu") && t) r = { screen: "konto", link: { kind: path.slice(1) as "bestaetigen" | "passwort-neu", token: t } };
  else if (path === "/bestenliste") r = { screen: "bestenliste", link: null };
  else if (path === "/anmelden" || path === "/konto") r = { screen: "konto", link: null };
  if (path && path !== "/" && path !== "/index.html") history.replaceState(null, "", "/");
  // Neuladen führt in die laufende Fahrt
  if (r.screen === "start" && !r.link && !r.partie) {
    const g = loadGame();
    if (g && g.status === "laufend" && !g.intro) r = { screen: g.equipped || g.log.length ? "play" : "brief", link: null };
  }
  return r;
}
const TITLES: Record<Screen, string> = {
  start: "Start",
  partien: "Partien",
  laufbahn: "Laufbahn",
  brief: "Lagebrief",
  equip: "Ausrüstung",
  play: "Fahrt",
  debrief: "Nachbesprechung",
  werft: "Werft",
  "feldzug-ausruestung": "Ausrüstung für den Feldzug",
  auszeichnungen: "Auszeichnungen",
  konto: "Konto",
  bestenliste: "Bestenliste",
  "fahrt-ansicht": "Fahrt ansehen",
  admin: "Admin-Bereich",
};
export const titleOf = (s: Screen) => TITLES[s];
