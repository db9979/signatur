// Gemerkte Ansicht der Bestenliste (Liste, Kreis, Filter) für die Dauer der Sitzung: beim Verlassen gemerkt, beim
// Wiederkommen (z. B. nach „Fahrt ansehen“) wieder genutzt. Nach dem Einreichen setzt die Nachbesprechung hier die
// passende Liste und die eingereichte Fahrt, damit die Bestenliste sie gleich zeigt und hervorhebt.

export type BestenlisteArt = "heute" | "woche" | "ewig";
export type BestenlisteKreis = "alle" | "freunde";
/** Filter der ewigen Liste, wie die API sie kennt (leer = alle). */
export interface BestenlisteFilter {
  mission: string;
  schiff: string;
  stufe: string;
  schauplatz: string;
  spielart?: string; // „schnell“ = eigene Liste der Schnellfahrt, „normal“ = ohne Schnellfahrten, leer = alle
}
export interface BestenlisteAnsicht {
  tab: BestenlisteArt;
  kreis: BestenlisteKreis;
  filter: BestenlisteFilter;
}
/** Startwerte von außen (alles optional). */
export interface BestenlisteStart {
  tab?: BestenlisteArt;
  kreis?: BestenlisteKreis;
  filter?: Partial<BestenlisteFilter>;
}

export const KEIN_FILTER: BestenlisteFilter = { mission: "", schiff: "", stufe: "", schauplatz: "", spielart: "" };
const STANDARD: BestenlisteAnsicht = { tab: "heute", kreis: "alle", filter: KEIN_FILTER };

let lastView: BestenlisteAnsicht | null = null;
let lastHighlight: number | null = null;

export function getBestenlisteAnsicht(): BestenlisteAnsicht {
  return lastView ?? STANDARD;
}

export function setBestenlisteAnsicht(v: BestenlisteAnsicht): void {
  lastView = v;
}

/** Eingereichte Fahrt, die hervorgehoben werden soll (bis zur nächsten Einreichung). */
export function getBestenlisteMarke(): number | null {
  return lastHighlight;
}

/** Startwerte mit der gemerkten oder der Standard-Ansicht zusammenführen. */
export function ansichtAus(start: BestenlisteStart | undefined): BestenlisteAnsicht {
  const base = getBestenlisteAnsicht();
  if (!start) return base;
  return { tab: start.tab ?? base.tab, kreis: start.kreis ?? base.kreis, filter: { ...(start.filter ? KEIN_FILTER : base.filter), ...start.filter } };
}

/** Die Bestenliste soll beim nächsten Öffnen diese Liste zeigen und die Fahrt `runId` hervorheben. */
export function zeigeInBestenliste(start: BestenlisteStart, runId: number | null): void {
  lastView = ansichtAus(start);
  lastHighlight = runId;
}

/** Passende Liste für eine eingereichte Fahrt: Tagesfahrt (wenn sie zählt) → „Heute“, sonst „Ewig“ mit ihren Filtern. */
export function ansichtFuerFahrt(f: { daily: boolean; counts: boolean; mission: string; schiff: string; stufe: string; schauplatz: string; spielart?: string }): BestenlisteStart {
  if (f.daily && f.counts) return { tab: "heute", kreis: "alle" };
  return { tab: "ewig", kreis: "alle", filter: { mission: f.mission, schiff: f.schiff, stufe: f.stufe, schauplatz: f.schauplatz, spielart: f.spielart ?? "normal" } };
}
