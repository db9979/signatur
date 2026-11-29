// Kurze Einführungen beim ersten Kontakt (0.8.1): U-Boot, eigene Waffen, Ereignisse/Nebenziele, Feldzug/Werft,
// Mehrspieler je Art und Rolle, Schnellfahrt. Je 3–5 Schritte, überspringbar, im Menü → Hilfe einzeln erneut abrufbar.
// Gespeichert wird nur, welche schon gezeigt wurden, und die zuletzt gesehene Version für „Was ist neu“; der Schlüssel
// wird für den Kontenabgleich angemeldet (beide Seiten vereinigt: gesehen bleibt gesehen, die neuere Version gewinnt).
// Frei von React, damit die Auswahl ohne Browser prüfbar ist.
import type { GameState } from "./core.ts";
import { RULES, knownEvents, waffenAn, waffenZiele } from "./core.ts";
import { registerSyncKey } from "./konto/abgleich.ts";
import { neuerAls } from "./neu.ts";

export const EINFUEHRUNGEN_KEY = "signatur.einfuehrungen.v1";

export type KurzKey = "uboot" | "waffen" | "ereignisse" | "feldzug" | "schnell" | "jaeger" | "gejagter" | "ujagd" | "gemeinsam";

export interface KurzSchritt {
  title: string;
  text: string;
  target?: string; // data-testid, das hervorgehoben wird (wenn sichtbar)
}

export interface Kurz {
  name: string; // im Menü
  schritte: KurzSchritt[];
}

export const KURZ: Record<KurzKey, Kurz> = {
  uboot: {
    name: "U-Boot",
    schritte: [
      { title: "Dein U-Boot", text: "Statt der Abstrahlung zählt die Tiefe: aufgetaucht bist du schnell und laut, auf Sehrohrtiefe sieht dich fast nur noch das Sonar, tief hört dich nur noch das Sonar.", target: "uboot-massnahmen" },
      { title: "Tiefe wechseln", text: "Jede Stufe Tiefenwechsel kostet 1 Hex Weg. „Tief“ geht nur über Tiefwasser und in Engstellen. Getaucht bist du immer still." },
      { title: "Batterie", text: "Getaucht leert sich die Batterie mit jedem Zug – Schleichfahrt spart. Schnorcheln auf Sehrohrtiefe lädt, ist aber laut. Ist sie leer, musst du auftauchen." },
      { title: "Sprungschicht und Torpedo", text: "Steht im Lagebrief eine Sprungschicht, macht sie dich tief für Überwasser-Sonar leiser. Dein Torpedo trifft gut, verrät aber deinen Ort." },
    ],
  },
  waffen: {
    name: "Eigene Waffen",
    schritte: [
      { title: "Eigene Waffen", text: "Jede Waffe kann ein Glied der gegnerischen Kette brechen – aber Feuern ist laut. Höchstens eine Waffe je Zug.", target: "waffen" },
      { title: "Ziel nur aus eigener Ortung", text: "Du brauchst eine eigene Ortung aus dem letzten Zug (Radar, Ausguck, Sonar, Hubschrauber). Ohne Ziel bleibt die Waffe grau und sagt, was fehlt." },
      { title: "Der Preis", text: "Vor dem Zug steht dabei, was der Schuss verrät („IR +2 · Kette Küste +2“) und wie gut er trifft. Die Küste bekommt deinen Ort." },
      { title: "Wann lohnt es sich?", text: "Den Aufklärer abschießen, der dich gerade meldet, oder den Schützen mit Feuerlösung ausschalten. Die Nachbesprechung zeigt, was jeder Schuss gebracht und gekostet hat." },
    ],
  },
  ereignisse: {
    name: "Ereignisse und Nebenziele",
    schritte: [
      { title: "Es kommt etwas dazwischen", text: "Während der Fahrt kann ein Funkspruch die Lage ändern: neuer Befehl, Verstärkung des Gegners, Ausfall an Bord oder ein Wetterumschwung.", target: "ereignisse" },
      { title: "Nebenziele", text: "Manche Ereignisse sind freiwillig: eine markierte Stelle aufklären, einen Fischer unbemerkt passieren, Funkstille halten oder einen Notruf beantworten. Erfüllt bringen sie Punkte, aber nie den Erfolg der Fahrt." },
      { title: "Auf der Karte", text: "Ziele von Nebenzielen und Notrufen stehen als Marke auf der Karte, angekündigte Verbände als Peilung. Die Auftragsplakette zählt offene Ereignisse." },
    ],
  },
  feldzug: {
    name: "Feldzug und Werft",
    schritte: [
      { title: "Der Feldzug", text: "Mehrere Fahrten hintereinander mit demselben Schiff. Rumpf, Abwehrmittel, Ausrüstung und Waffenvorrat bleiben von Fahrt zu Fahrt – Schäden auch." },
      { title: "Werft", text: "Nach jeder Fahrt gibt es Werftpunkte, mehr bei Erfolg. Damit reparierst du den Rumpf, füllst Abwehrmittel und Waffen auf oder baust die Ausrüstung um.", target: "werftpunkte" },
      { title: "Nächste Fahrt", text: "Die Vorschau nennt Auftrag, Schauplatz und was sich lohnt. Übrige Punkte bleiben für später." },
      { title: "Endwertung", text: "Am Ende zählen alle Fahrten zusammen, dazu ein Bonus je erfüllter Mission und wenn das Schiff übersteht." },
    ],
  },
  schnell: {
    name: "Schnellfahrt",
    schritte: [
      { title: "Schnellfahrt", text: "Kleine Karte, 8 bis 10 Züge, nur 3 bis 4 Gegner – eine ganze Fahrt in wenigen Minuten." },
      { title: "Gleiche Regeln", text: "Signatur, Kette und Abwehr funktionieren wie immer. Weniger Platz heißt aber: weniger Umwege, jeder Zug zählt." },
      { title: "Wertung", text: "Schnellfahrten haben eine eigene Bestenliste und bringen halbe Erfahrung für die Laufbahn." },
    ],
  },
  jaeger: {
    name: "Mehrspieler: Jäger",
    schritte: [
      { title: "Du bist der Jäger", text: "Du stellst die Küste gegen einen anderen Kapitän auf. Erst setzt du deine Mittel mit Punkten auf die Karte, dann spielt ihr Zug um Zug gleichzeitig." },
      { title: "Du siehst nur, was du ortest", text: "Kontakte haben Unsicherheit, die Kette je Seite zeigt, wie weit du bist. Wo der Gegner wirklich fährt, weißt du nicht." },
      { title: "Drei Befehlspunkte", text: "Je Zug: Sensoren senden oder schweigen, Boote bewegen, den Seefernaufklärer lenken, Scheinmeldungen – und ab Kette 4 Feuer frei auf den vermuteten Ort." },
      { title: "Frist", text: "Jeder Zug hat eine Frist. Läuft sie ab, übernimmt die KI deine Befehle. „Du bist dran“ kommt per Mitteilung." },
    ],
  },
  gejagter: {
    name: "Mehrspieler: Gejagter",
    schritte: [
      { title: "Du bist der Gejagte", text: "Du fährst wie gewohnt – aber die Küste führt ein Mensch. Er hat seine Mittel selbst aufgestellt; dein Lagebrief kann trotzdem Fehler haben." },
      { title: "Gleichzeitige Züge", text: "Du gibst deine Befehle ab und wartest auf den Gegner. Bis zur Auswertung kannst du sie noch ändern." },
      { title: "Er denkt mit", text: "Ein Mensch fällt eher auf Haken herein – oder auch nicht. Er kann Scheinmeldungen funken und schießt auf den Ort, an dem er dich vermutet." },
      { title: "Frist", text: "Verpasst du die Frist, hält dein Schiff still Kurs. Revanche gibt es nach der Partie mit getauschten Rollen." },
    ],
  },
  ujagd: {
    name: "Mehrspieler: U-Boot gegen U-Jäger",
    schritte: [
      { title: "U-Boot gegen U-Jäger", text: "Einer fährt das U-Boot, der andere jagt es mit Fregatte, Hubschrauber, Seefernaufklärer und Horchkette." },
      { title: "Als U-Boot", text: "Alle U-Boot-Regeln gelten: Tiefe, Batterie, Schnorcheln, Sprungschicht. Pingt die Fregatte aktiv, hörst du sie mit Peilung und Entfernung." },
      { title: "Als U-Jäger", text: "Aktives Sonar findet das Boot je nach Tiefe, verrät aber die Fregatte. Der Hubschrauber taucht sein Sonar an einem Punkt, der Seefernaufklärer wirft Bojenfelder." },
      { title: "Bestenliste", text: "U-Boot und U-Jäger werden getrennt gewertet – eigene Bestenlisten neben „Jäger gegen Gejagten“." },
    ],
  },
  gemeinsam: {
    name: "Mehrspieler: Gemeinsam",
    schritte: [
      { title: "Gemeinsam gegen die KI", text: "Zwei Kapitäne, eine Karte, dieselbe Küste. Beim Geleit bringt der Geleitschutz den Versorger durch, der Partner jagt voraus; beim Durchbruch zu zweit müsst ihr beide durch." },
      { title: "Datenlink", text: "Senden beide den Datenlink, seht ihr im nächsten Zug das Lagebild des anderen. Er macht dich aber lauter (Abstrahlung +1)." },
      { title: "Fla-Schirm", text: "Bleibt ihr höchstens 2 Hex beieinander, schützen die Fla-FK des Geleitschutzes auch den Partner." },
      { title: "Funk", text: "Kurze Vorlagen („Gehe still“, „Brauche Fla-Schutz“) oder eigener Text. Gewertet wird gemeinsam: beide am Ziel ist der volle Sieg." },
    ],
  },
};

export const KURZ_KEYS = Object.keys(KURZ) as KurzKey[];

export interface EinfuehrungStand {
  gesehen: Partial<Record<KurzKey, number>>; // Zeitpunkt der ersten Anzeige
  neu?: string; // zuletzt gesehene Version für „Was ist neu“
}

const isKey = (k: string): k is KurzKey => k in KURZ;

/** Gespeicherten Stand prüfen (fremde oder alte Daten werden zu Standardwerten). */
export function parseStand(raw: unknown): EinfuehrungStand {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const g = o.gesehen && typeof o.gesehen === "object" && !Array.isArray(o.gesehen) ? (o.gesehen as Record<string, unknown>) : {};
  const gesehen: EinfuehrungStand["gesehen"] = {};
  for (const [k, v] of Object.entries(g)) if (isKey(k) && typeof v === "number" && Number.isFinite(v)) gesehen[k] = v;
  const out: EinfuehrungStand = { gesehen };
  if (typeof o.neu === "string" && /^\d+\.\d+\.\d+$/.test(o.neu)) out.neu = o.neu;
  return out;
}

/** Abgleich: gesehen ist gesehen (frühester Zeitpunkt), bei der Version gewinnt die neuere. */
export function unionStand(local: unknown, remote: unknown): EinfuehrungStand {
  const a = parseStand(local);
  const b = parseStand(remote);
  const gesehen: EinfuehrungStand["gesehen"] = { ...b.gesehen };
  for (const [k, v] of Object.entries(a.gesehen) as [KurzKey, number][]) gesehen[k] = Math.min(v, gesehen[k] ?? v);
  const out: EinfuehrungStand = { gesehen };
  const neu = !a.neu ? b.neu : !b.neu ? a.neu : neuerAls(a.neu, b.neu) ? a.neu : b.neu;
  if (neu) out.neu = neu;
  return out;
}

registerSyncKey({ key: "einfuehrungen", storage: EINFUEHRUNGEN_KEY, merge: "vereinigen", label: "Einführungen", union: unionStand });

export function loadStand(): EinfuehrungStand {
  try {
    const raw = localStorage.getItem(EINFUEHRUNGEN_KEY);
    return parseStand(raw ? JSON.parse(raw) : null);
  } catch {
    return parseStand(null);
  }
}

export function saveStand(s: EinfuehrungStand): void {
  try {
    localStorage.setItem(EINFUEHRUNGEN_KEY, JSON.stringify(parseStand(s)));
  } catch {
    /* Speicher voll oder gesperrt: gilt nur für diese Sitzung */
  }
}

export function markiere(s: EinfuehrungStand, k: KurzKey, now: number): EinfuehrungStand {
  return s.gesehen[k] !== undefined ? s : { ...s, gesehen: { ...s.gesehen, [k]: now } };
}

/** Welche Einführungen passen zu dieser Solo-Fahrt (Reihenfolge = Reihenfolge der Anzeige)? Nicht in der Einführung. */
export function soloAusloeser(g: GameState | null): KurzKey[] {
  if (!g || g.intro || g.status !== "laufend" || !g.equipped) return [];
  const out: KurzKey[] = [];
  if (g.mode === "schnell") out.push("schnell");
  if (g.ship.cls === "uboot") out.push("uboot");
  // Waffen: eigens mitgenommen oder zum ersten Mal ein Ziel in Reichweite (Luftabwehr hat jedes Schiff)
  const arts = waffenAn(g.ship, RULES);
  const gewaehlt = g.ship.equipment.some((e) => e === "seeziel" || e === "ujagd" || e === "ubMinen");
  if (arts.length > 0 && (gewaehlt || arts.some((a) => waffenZiele(g, a, RULES).length > 0))) out.push("waffen");
  if (knownEvents(g).length > 0) out.push("ereignisse");
  return out;
}

/** Einführung für eine laufende Partie nach Art und Rolle. */
export function partieAusloeser(art: string, rolle: string): KurzKey | null {
  if (art === "gemeinsam") return "gemeinsam";
  if (art === "ujagd") return "ujagd";
  if (art === "jagd" && (rolle === "jaeger" || rolle === "gejagter")) return rolle;
  return null;
}

/** Noch nicht gezeigte aus einer Liste. */
export function offen(s: EinfuehrungStand, keys: KurzKey[]): KurzKey[] {
  return keys.filter((k) => s.gesehen[k] === undefined);
}
