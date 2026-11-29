// Glossar-Prüfung: liest die verbotenen Varianten aus docs/GLOSSAR.md und sucht sie in den sichtbaren Texten
// (Zeichenketten- und Template-Literale, JSX-Text) der Quelldateien. Kommentare, Bezeichner und Importpfade
// zählen nicht. Genutzt von den Glossar-Tests in packages/signatur-core und apps/signatur; auch direkt aufrufbar:
//   node scripts/glossar.ts            → listet alle Treffer, Rückgabewert 1 bei Treffern
import fs from "node:fs";
import path from "node:path";

export const WURZEL = path.resolve(import.meta.dirname, "..");

export interface Variante {
  /** Schreibweise im Glossar, z. B. „Frachter*“. */
  roh: string;
  /** Der Begriff, der stattdessen gilt. */
  begriff: string;
  muster: RegExp;
}

export interface Text {
  datei: string;
  zeile: number;
  text: string;
}

export interface Treffer extends Text {
  variante: Variante;
}

/** Ausnahmen: genau dieser Text in dieser Datei ist trotz Treffer erlaubt (Begründung steht im Glossar). */
export interface Ausnahme {
  datei: string;
  text: string;
}

/** Begründet in docs/GLOSSAR.md, Abschnitt „Ausnahmen der Prüfung“. */
export const AUSNAHMEN: Ausnahme[] = [{ datei: "packages/signatur-core/src/events.ts", text: "Funkpeilung" }];

const ESC = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `Wort` = ganzes Wort (Groß/klein genau); `Wort*` = Wortanfang mit beliebiger Endung. */
export function muster(roh: string): RegExp {
  const praefix = roh.endsWith("*");
  const kern = ESC(praefix ? roh.slice(0, -1) : roh);
  const B = "(?<![A-Za-zÄÖÜäöüß0-9-])";
  const E = praefix ? "" : "(?![A-Za-zÄÖÜäöüß0-9-])";
  return new RegExp(`${B}${kern}${E}`, "u");
}

/** Tabelle „| Begriff | Bedeutung | nicht verwenden |“: Varianten stehen in Backticks in der dritten Spalte. */
export function leseGlossar(datei = path.join(WURZEL, "docs/GLOSSAR.md")): Variante[] {
  const out: Variante[] = [];
  for (const zeile of fs.readFileSync(datei, "utf8").split("\n")) {
    if (zeile.startsWith("## Ausnahmen")) break;
    if (!zeile.startsWith("|")) continue;
    const spalten = zeile.split("|").map((s) => s.trim());
    if (spalten.length < 5) continue;
    const begriff = spalten[1]!.replace(/\*\*/g, "");
    for (const m of spalten[3]!.matchAll(/`([^`]+)`/g)) out.push({ roh: m[1]!, begriff, muster: muster(m[1]!) });
  }
  return out;
}

const WORTZEICHEN = /[A-Za-zÄÖÜäöüß0-9_$)\]]/;

/** Kleiner Zerleger: sammelt Zeichenketten, Template-Teile und (bei .tsx) JSX-Text; überspringt Kommentare. */
export function texte(quelle: string, jsx: boolean): Array<{ pos: number; text: string }> {
  const out: Array<{ pos: number; text: string }> = [];
  const stapel: number[] = []; // offene `${`-Klammertiefen
  let tiefe = 0;
  let i = 0;
  let letztes = ""; // letztes bedeutsames Zeichen (für Regex-/JSX-Erkennung)
  const n = quelle.length;
  const template = (start: number) => {
    let j = start;
    let buf = "";
    while (j < n) {
      const c = quelle[j]!;
      if (c === "\\") { buf += quelle[j + 1] ?? ""; j += 2; continue; }
      if (c === "`") { out.push({ pos: start, text: buf }); return { ende: j + 1, offen: false }; }
      if (c === "$" && quelle[j + 1] === "{") { out.push({ pos: start, text: buf }); return { ende: j + 2, offen: true }; }
      buf += c;
      j++;
    }
    return { ende: n, offen: false };
  };
  while (i < n) {
    const c = quelle[i]!;
    const d = quelle[i + 1];
    if (c === "/" && d === "/") { i = quelle.indexOf("\n", i); if (i < 0) break; continue; }
    if (c === "/" && d === "*") { const e = quelle.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      let buf = "";
      while (j < n && quelle[j] !== c && quelle[j] !== "\n") {
        if (quelle[j] === "\\") { buf += quelle[j + 1] ?? ""; j += 2; continue; }
        buf += quelle[j];
        j++;
      }
      out.push({ pos: i, text: buf });
      i = j + 1;
      letztes = "a";
      continue;
    }
    if (c === "`") {
      const r = template(i + 1);
      if (r.offen) { stapel.push(tiefe); tiefe++; }
      i = r.ende;
      letztes = r.offen ? "{" : "a";
      continue;
    }
    if (c === "}" && stapel.length && stapel[stapel.length - 1] === tiefe - 1) {
      stapel.pop();
      tiefe--;
      const r = template(i + 1);
      if (r.offen) { stapel.push(tiefe); tiefe++; }
      i = r.ende;
      letztes = r.offen ? "{" : "a";
      continue;
    }
    if (c === "/" && !WORTZEICHEN.test(letztes)) {
      // Regex-Literal überspringen
      let j = i + 1;
      let klasse = false;
      while (j < n && quelle[j] !== "\n") {
        const z = quelle[j];
        if (z === "\\") { j += 2; continue; }
        if (z === "[") klasse = true;
        else if (z === "]") klasse = false;
        else if (z === "/" && !klasse) break;
        j++;
      }
      i = j + 1;
      while (i < n && /[a-z]/.test(quelle[i]!)) i++;
      letztes = "a";
      continue;
    }
    if (jsx && c === ">" ) {
      // JSX-Text: bis zum nächsten < oder {, nur wenn er wie Text aussieht
      let j = i + 1;
      while (j < n && quelle[j] !== "<" && quelle[j] !== "{" && quelle[j] !== "}" && quelle[j] !== ">") j++;
      const t = quelle.slice(i + 1, j);
      if ((quelle[j] === "<" || quelle[j] === "{") && /[A-Za-zÄÖÜäöüß]/.test(t) && !/[;=()]|&&|\|\|/.test(t)) out.push({ pos: i + 1, text: t.replace(/\s+/g, " ").trim() });
      i++;
      letztes = ">";
      continue;
    }
    if (c === "{") tiefe++;
    if (c === "}") tiefe--;
    letztes = c;
    i++;
  }
  return out;
}

/** Importpfade und Dateinamen sind keine Anzeigetexte. */
const MODULPFAD = /^(\.{1,2}\/|@[a-z]|node:)|^[\w./-]+\.(tsx?|mjs|js|css|json|svg|png)$/;

function dateien(ordner: string, out: string[] = []): string[] {
  if (!fs.statSync(ordner).isDirectory()) { out.push(ordner); return out; }
  for (const e of fs.readdirSync(ordner, { withFileTypes: true })) {
    const p = path.join(ordner, e.name);
    if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== "dist") dateien(p, out); }
    else if (/\.(ts|tsx|html)$/.test(e.name) && !e.name.endsWith(".d.ts")) out.push(p);
  }
  return out;
}

/** Alle sichtbaren Texte unterhalb der Ordner (relativ zur Wurzel). HTML: Text zwischen Tags. */
export function sammle(ordner: string[]): Text[] {
  const out: Text[] = [];
  for (const o of ordner) for (const f of dateien(path.join(WURZEL, o))) {
    const q = fs.readFileSync(f, "utf8");
    const rel = path.relative(WURZEL, f);
    const liste = f.endsWith(".html")
      ? [...q.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, (m) => " ".repeat(m.length)).matchAll(/>([^<]+)</g)].map((m) => ({ pos: m.index! + 1, text: m[1]!.trim() }))
      : texte(q, f.endsWith(".tsx"));
    for (const t of liste) {
      if (!/[A-Za-zÄÖÜäöüß]/.test(t.text) || MODULPFAD.test(t.text)) continue;
      out.push({ datei: rel, zeile: q.slice(0, t.pos).split("\n").length, text: t.text });
    }
  }
  return out;
}

export function pruefe(ordner: string[], ausnahmen: Ausnahme[] = AUSNAHMEN, varianten = leseGlossar()): Treffer[] {
  const out: Treffer[] = [];
  for (const t of sammle(ordner)) {
    for (const v of varianten) {
      if (!v.muster.test(t.text)) continue;
      if (ausnahmen.some((a) => t.datei.startsWith(a.datei) && t.text === a.text)) continue;
      out.push({ ...t, variante: v });
    }
  }
  return out;
}

export const zeige = (t: Treffer) => `${t.datei}:${t.zeile}  „${t.variante.roh}“ → ${t.variante.begriff}: ${t.text.slice(0, 140)}`;

if (import.meta.main) {
  const ordner = process.argv.slice(2);
  const treffer = pruefe(ordner.length ? ordner : ["packages/signatur-core/src", "apps/signatur/src", "apps/server/src"]);
  for (const t of treffer) console.log(zeige(t));
  console.log(`${treffer.length} Treffer`);
  process.exitCode = treffer.length ? 1 : 0;
}
