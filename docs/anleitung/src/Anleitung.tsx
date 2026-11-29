// Die ganze Anleitung in Lesereihenfolge: Titelseite, Inhalt, Kapitel (Nummern aus ordnung.ts), Teil für Admins
// (Anhang A). Jedes Kapitel liegt in einer eigenen Datei unter kapitel/.
import { ShipSide } from "../../../apps/signatur/src/components/schiffe/Seitenansicht.tsx";
import { Spielmarke } from "../../../apps/signatur/src/components/karte/Spielmarke.tsx";
import { DATUM, VERSION } from "./daten.ts";
import { K01Worum } from "./kapitel/k01-worum.tsx";
import { K02Schnellstart } from "./kapitel/k02-schnellstart.tsx";
import { K03Tour } from "./kapitel/k03-tour.tsx";
import { K04Signaturen } from "./kapitel/k04-signaturen.tsx";
import { K05Haltung } from "./kapitel/k05-haltung.tsx";
import { K06Kette } from "./kapitel/k06-kette.tsx";
import { K07Abwehr } from "./kapitel/k07-abwehr.tsx";
import { K08Umwelt } from "./kapitel/k08-umwelt.tsx";
import { K09Ausruestung } from "./kapitel/k09-ausruestung.tsx";
import { K10Waffen } from "./kapitel/k10-waffen.tsx";
import { K11Gegner } from "./kapitel/k11-gegner.tsx";
import { K12Schiffe } from "./kapitel/k12-schiffe.tsx";
import { K13Missionen } from "./kapitel/k13-missionen.tsx";
import { K14Nachbesprechung } from "./kapitel/k14-nachbesprechung.tsx";
import { K15Modi } from "./kapitel/k15-modi.tsx";
import { K16Konto } from "./kapitel/k16-konto.tsx";
import { K17Mehrspieler } from "./kapitel/k17-mehrspieler.tsx";
import { K18Taktik } from "./kapitel/k18-taktik.tsx";
import { K19Fragen } from "./kapitel/k19-fragen.tsx";
import { K20Glossar } from "./kapitel/k20-glossar.tsx";
import { AnhangAdmin } from "./kapitel/a-admin.tsx";

function Titelseite() {
  return (
    <section className="titelseite">
      <div className="titelblatt">
        <div>
          <div className="ober">Spielanleitung</div>
          <h1>Signatur</h1>
          <p className="unter">Ein Schiff, ein Auftrag. Gewonnen wird, wer nicht gefunden wird – und wer gefunden wird, bricht die Kette.</p>
        </div>
        <div className="mitte">
          <svg viewBox="-60 -34 120 68" style={{ width: "150mm" }} aria-hidden="true">
            <circle r="31" fill="none" stroke="var(--a-linie)" strokeWidth="0.4" />
            <circle r="21" fill="none" stroke="var(--a-linie)" strokeWidth="0.4" strokeDasharray="1.5 1.5" />
            <circle r="11" fill="none" stroke="var(--a-linie)" strokeWidth="0.4" />
            <path d="M-58,0 H58 M0,-33 V33" stroke="var(--a-linie)" strokeWidth="0.3" />
            <g transform="translate(-36 -14) scale(1.15)">
              <Spielmarke k="kuestenradar" still />
            </g>
            <g transform="translate(38 -16) scale(1.15)">
              <Spielmarke k="aufklaerer" look="vermutet" badge="?" still />
            </g>
            <g transform="translate(34 18) scale(1.15)">
              <Spielmarke k="uboot" still />
            </g>
            <g transform="translate(-34 20) scale(1.15)">
              <Spielmarke k="schnellboot" look="vermutet" badge="?" still />
            </g>
            <g transform="translate(-22 -6) scale(0.22)">
              <ShipSide cls="fregatte" still className="" />
            </g>
          </svg>
        </div>
        <div className="daten">
          <span>
            Version <b>{VERSION}</b>
          </span>
          <span>Stand {DATUM}</span>
          <span>Handy · PC · offline</span>
        </div>
      </div>
    </section>
  );
}

function Verzeichnis() {
  return (
    <section className="kapitel verzeichnis-kapitel" data-titel="Inhalt">
      <h1 id="inhalt">Inhalt</h1>
      <p className="klein">Die Seitenzahlen sind Links: Ein Klick (oder Tipp) springt zum Kapitel. Die Lesezeichen deines PDF-Programms zeigen dieselbe Gliederung.</p>
      <ol className="verzeichnis" />
    </section>
  );
}

function TeilAdmin() {
  return (
    <section className="teil">
      <div className="teilblatt">
        <div className="ober">Teil B</div>
        <h1>Für Admins</h1>
        <p>Betrieb des Servers: Einladungscodes, Mailserver, Spieler, Partien und gemeldete Nachrichten, Fehlerberichte, Überwachung und Sicherungen. Wer nur spielen möchte, braucht diesen Teil nicht.</p>
      </div>
    </section>
  );
}

export function Anleitung() {
  return (
    <>
      <Titelseite />
      <Verzeichnis />
      <K01Worum />
      <K02Schnellstart />
      <K03Tour />
      <K04Signaturen />
      <K05Haltung />
      <K06Kette />
      <K07Abwehr />
      <K08Umwelt />
      <K09Ausruestung />
      <K10Waffen />
      <K11Gegner />
      <K12Schiffe />
      <K13Missionen />
      <K14Nachbesprechung />
      <K15Modi />
      <K16Konto />
      <K17Mehrspieler />
      <K18Taktik />
      <K19Fragen />
      <K20Glossar />
      <TeilAdmin />
      <AnhangAdmin />
    </>
  );
}
