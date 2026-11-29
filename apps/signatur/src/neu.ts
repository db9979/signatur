// „Was ist neu“: kurze Spielertexte je Version (CHANGELOG.md bleibt technisch). Nach einem Update zeigt die App
// einmalig die Einträge seit der zuletzt gesehenen Version; bei der Erstinstallation nichts (nur die Version merken).
// Neue Version: oben einen Eintrag ergänzen – verständlich, aus Sicht der Spielerin, höchstens vier Punkte.

export interface NeuEintrag {
  version: string;
  titel: string;
  punkte: string[];
}

export const NEU: NeuEintrag[] = [
  {
    version: "0.8.2",
    titel: "Waffen in der Ausrüstung und neue Anleitung",
    punkte: [
      "Seezielflugkörper, zusätzliche Leichttorpedos und Minen kannst du jetzt vor dem Auslaufen in der Ausrüstung wählen.",
      "Einheitliche Begriffe überall im Spiel, z. B. immer „Schnellboot“ und „Seefernaufklärer“.",
      "Die Anleitung (Menü → Hilfe) ist neu – mit Kapiteln zu eigenen Waffen und zum Mehrspieler.",
    ],
  },
  {
    version: "0.8.1",
    titel: "Einführungen und mehr Verlässlichkeit",
    punkte: [
      "Kurze Einführungen, wenn du etwas zum ersten Mal triffst: U-Boot, eigene Waffen, Ereignisse, Feldzug und Werft, Schnellfahrt und jede Mehrspieler-Art. Überspringbar, im Menü unter Hilfe jederzeit wieder abrufbar.",
      "Diese Seite: nach einem Update steht hier kurz, was neu ist.",
      "Stürzt etwas ab, meldet die App den Fehler ohne persönliche Daten, damit er schnell behoben wird.",
      "Viele Verbesserungen im Hintergrund für Konto, Bestenliste und Partien.",
    ],
  },
  {
    version: "0.8.0",
    titel: "Neue Mehrspieler-Arten",
    punkte: [
      "U-Boot gegen U-Jäger: einer taucht, der andere jagt mit Fregatte, Hubschrauber, Seefernaufklärer und Horchkette.",
      "Gemeinsam gegen die KI: Geleit oder Durchbruch zu zweit, mit Datenlink, Fla-Schirm und Funk.",
      "Eigene Bestenlisten für jede Partie-Art.",
    ],
  },
  {
    version: "0.7.2",
    titel: "Werft lädt nach",
    punkte: ["Im Feldzug füllt die Werft Seezielflugkörper, Leichttorpedos und Minen wieder auf.", "Auf offener See bricht ein Abschuss die Meldung nicht mehr, wenn die Funkpeilstelle dich hört."],
  },
  {
    version: "0.7.1",
    titel: "Eigene Waffen",
    punkte: ["Luftabwehr gegen Aufklärer, Seezielflugkörper, U-Jagd und Minen legen mit dem U-Boot.", "Jeder Schuss kann ein Glied der Kette brechen – verrät aber deinen Ort."],
  },
  {
    version: "0.7.0",
    titel: "Mehrspieler: Jäger gegen Gejagten",
    punkte: ["Partie gegen einen anderen Kapitän im Briefwechsel: einer stellt die Küste auf, der andere fährt durch.", "„Du bist dran“ per Mitteilung und Mail, Revanche mit getauschten Rollen."],
  },
];

const teile = (v: string) => v.split(".").map((x) => Number.parseInt(x, 10) || 0);

/** Ist Version a neuer als b? */
export function neuerAls(a: string, b: string): boolean {
  const x = teile(a);
  const y = teile(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

/** Einträge neuer als `gesehen` und höchstens `aktuell`, neueste zuerst. Ohne gesehene Version: nichts. */
export function neuSeit(gesehen: string | undefined, aktuell: string, liste: NeuEintrag[] = NEU): NeuEintrag[] {
  if (!gesehen) return [];
  return liste.filter((e) => neuerAls(e.version, gesehen) && !neuerAls(e.version, aktuell)).sort((a, b) => (neuerAls(a.version, b.version) ? -1 : 1));
}

/** Die letzten Einträge bis zur laufenden Version (für den Aufruf aus dem Menü). */
export function neuBis(aktuell: string, n = 3, liste: NeuEintrag[] = NEU): NeuEintrag[] {
  return liste.filter((e) => !neuerAls(e.version, aktuell)).sort((a, b) => (neuerAls(a.version, b.version) ? -1 : 1)).slice(0, n);
}

/** Version, ab der „Was ist neu“ zählt, wenn noch keine gespeichert ist: mit alten Spieldaten (vor 0.8.1 gab es die
 *  Seite nicht) ab 0.8.0, sonst Erstinstallation – dann gilt die laufende Version als gesehen. */
export function startVersion(alteDaten: boolean, aktuell: string): string {
  return alteDaten && neuerAls(aktuell, "0.8.0") ? "0.8.0" : aktuell;
}
