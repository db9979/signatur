// Mehrspieler: Partien im Briefwechsel (Anlegen, Einladung, Fristen, Benachrichtigung), Jäger gegen Gejagten, Revanche,
// Bestenlisten. U-Boot gegen U-Jäger und Gemeinsam stehen in k17-mehrspieler-arten.tsx. Zahlen aus PARTIE (Spielkern)
// und dem Server (skripte/daten.mjs).
import { Bild, BildZeile, H2, Kapitel, KapVerweis, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { KATALOG, PARTIE, R, SCHEIN_VORLAGEN, SERVER, STUFE_NAMEN, STUFEN, theaterName } from "../daten.ts";
import { Gemeinsam, Katalog, UJagd } from "./k17-mehrspieler-arten.tsx";

const P = PARTIE;
const K = P.kosten;
const S = SERVER;
const liste = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} und ${xs[xs.length - 1]}` : (xs[0] ?? ""));

export function K17Mehrspieler() {
  return (
    <Kapitel id="mehrspieler" titel="Mehrspieler: Partien" vorspann="Eine Partie spielst du gegen oder mit einem anderen Kapitän – als Briefwechsel: Jeder zieht, wann er Zeit hat. Der Server rechnet die Regeln und zeigt jedem nur seine eigene Sicht. Für Partien brauchst du ein Konto.">
      <H2 id="mehrspieler-arten">Drei Arten</H2>
      <ul>
        <li>
          <b>Jäger gegen Gejagten:</b> Einer fährt das Schiff (der Gejagte), der andere stellt die Küste auf und führt sie (der Jäger).
        </li>
        <li>
          <b>U-Boot gegen U-Jäger:</b> Einer fährt das U-Boot, der andere jagt es mit Fregatte, Hubschrauber, Seefernaufklärer und Horchkette.
        </li>
        <li>
          <b>Gemeinsam gegen die KI:</b> Zwei Kapitäne, zwei Schiffe, eine Karte – gegen die Küste, die der Computer führt.
        </li>
      </ul>
      <p>
        Beide geben ihre Befehle <b>gleichzeitig</b> ab; ausgewertet wird, sobald beide abgegeben haben. Bis dahin kannst du deine Befehle noch ändern. Jeder Spieler hat höchstens {S.hoechstPartien} laufende Partien. Beim ersten Zug jeder Art erklärt eine kurze Einführung das Wichtigste (im Menü unter Hilfe wieder abrufbar).
      </p>

      <H2 id="mehrspieler-anlegen">Partie anlegen und einladen</H2>
      <p>
        Im Menü öffnet <b>Partien</b> die Liste deiner Partien. „Neue Partie“ fragt nach Art, Gegner bzw. Partner, Stufe, Mission, Zugfrist, deiner Rolle (oder Zufall) und dem Schauplatz. Einladen kannst du per <b>Kapitänsname</b> – der andere bekommt eine Mail und eine Mitteilung – oder per <b>Link oder Code</b> (sechs Zeichen), den du selbst weitergibst. Eine Einladung gilt {S.einladungTage} Tage.
      </p>
      <Bild
        name="partie-anlegen-pc"
        legende={{
          art: "Art der Partie.",
          einladen: "Per Kapitänsname oder per Link/Code.",
          gegner: "Kapitänsname des anderen.",
          stufe: "Stufe: bestimmt die Aufstellungspunkte und die Fehler im Lagebrief.",
          mission: "Mission (je nach Art).",
          frist: "Zugfrist.",
          rolle: "Deine Rolle.",
          ort: "Schauplatz.",
          senden: "Einladung verschicken.",
        }}
      />
      <BildZeile>
        <Bild name="einladung-handy" legende={{ rolle: "Deine Rolle in dieser Partie.", annehmen: "Annehmen.", ablehnen: "Ablehnen." }} />
        <Bild name="partien-handy" legende={{ amzug: "Partien, in denen du am Zug bist – mit Frist.", neu: "Neue Partie." }} />
      </BildZeile>
      <Bild name="partien-pc" legende={{ neu: "Neue Partie.", code: "Einladung mit Code öffnen.", wartet: "Partien, die auf den anderen warten.", beendet: "Beendete Partien mit Ergebnis.", bestenliste: "Bestenlisten je Art." }} />

      <H2 id="mehrspieler-fristen">Fristen und Benachrichtigung</H2>
      <p>
        Die Zugfrist wählst du beim Anlegen: {liste(S.fristen.map((h) => `${h} h`))} (Standard 24 h). Zwei Stunden vor Ablauf kommt eine <b>Erinnerung</b>. Läuft die Frist ab, wird der Zug für den Säumigen gegeben:
      </p>
      <ul>
        <li>
          <b>Gejagter, U-Boot:</b> Das Schiff hält seine Haltung und bewegt sich nicht (das U-Boot bleibt in seiner Tiefe; reicht die Batterie nicht, schnorchelt es oder taucht auf).
        </li>
        <li>
          <b>Jäger, U-Jäger:</b> Die KI handelt nach Dienstvorschrift; die Meldungen des Jägers sagen es.
        </li>
        <li>
          <b>Gemeinsam:</b> Die KI fährt dein Schiff leise Richtung Ziel – ohne Feuer und ohne Datenlink.
        </li>
      </ul>
      <p>Nach drei verpassten Zügen gilt die Partie als aufgegeben. „Du bist dran“, Erinnerung, Einladung und Ergebnis kommen als Mail und als Push-Mitteilung; welche du willst, stellst du in deinem Konto ein (<KapVerweis id="konto" ziel="konto-seite" />).</p>
      <BildZeile spalten={3}>
        <Bild name="mail-du-bist-dran" unter="Mail „Du bist dran“ im Stil eines Funkspruchs." breite={52} />
        <Bild name="mail-erinnerung" unter="Erinnerung vor Fristende." breite={52} />
        <Bild name="warte-auf-gegner-handy" legende={{ warte: "Befehle abgegeben – warte auf den anderen.", aendern: "Befehl noch ändern." }} />
      </BildZeile>

      <H2 id="mehrspieler-jagd">Jäger gegen Gejagten</H2>
      <p>
        Der Gejagte fährt {liste(P.schiffe.map((c) => R.classes[c].name))} auf {liste(P.schauplaetze.map(theaterName))}, Mission Durchbruch. Er gewinnt, wenn er das Ziel erreicht; der Jäger gewinnt, wenn er das Schiff versenkt oder die Zeit abläuft.
      </p>
      <h3>Aufstellung (Jäger, vor Zug 1)</h3>
      <p>
        Der Jäger setzt seine Mittel mit Aufstellungspunkten auf die Karte: {STUFEN.map((d) => `${STUFE_NAMEN[d]} ${P.punkte[d]}`).join(", ")}. Höchstens {P.hoechstGleiche} gleiche Mittel, mindestens {P.abstandStart} Hex Abstand zum Startfeld des Gejagten. Wählst du ein Mittel, zeigt die Karte die erlaubten Felder und die Platzregel.
      </p>
      <Katalog eintraege={KATALOG} />
      <Bild name="aufstellung-platz-pc" legende={{ katalog: "Katalog mit Punkten.", platz: "Platzregel des gewählten Mittels.", karte: "Erlaubte Felder (umrandet).", punkte: "Verbrauchte Punkte." }} />
      <Bild name="aufstellung-pc" legende={{ punkte: "Punkte: verbraucht / verfügbar.", senden: "Aufstellung abschicken (mit Rückfrage)." }} />
      <h3>Lagebrief und Schiffswahl (Gejagter)</h3>
      <p>Der Lagebrief des Gejagten entsteht aus der echten Aufstellung – mit Fehlern wie im Einzelspiel (Normal eine Angabe, Schwer zwei). Erst danach wählt der Gejagte Schiff und Ausrüstung, ohne die Aufstellung zu kennen. Dann fährt er wie gewohnt.</p>
      <BildZeile>
        <Bild name="partie-lagebrief-handy" legende={{ text: "Lagebrief: Die Küste führt diesmal ein Mensch.", weiter: "Weiter zur Schiffswahl." }} />
        <Bild name="schiffswahl-handy" legende={{ wahl: "Schiff wählen.", weiter: "Weiter zur Ausrüstung." }} />
      </BildZeile>
      <h3>Der Zug des Jägers</h3>
      <p>
        Der Jäger sieht <b>seine</b> Kette je Seite, seine Kontakte (mit Fehlmeldungen) und den vermuteten Ort – nie den wahren. Je Zug hat er <b>{P.bp} Befehlspunkte (BP)</b>:
      </p>
      <table className="ganz">
        <thead>
          <tr>
            <th>Befehl</th>
            <th className="z">BP</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Sensor senden oder schweigen (Radar, aktives Sonar) – ein schweigender Sensor findet nichts, kann aber auch nicht gepeilt werden</td>
            <td className="z">{K.sensor}</td>
          </tr>
          <tr>
            <td>Schnellboot oder U-Boot bewegen</td>
            <td className="z">{K.bewegen}</td>
          </tr>
          <tr>
            <td>Kurs des Seefernaufklärers festlegen</td>
            <td className="z">{K.kurs}</td>
          </tr>
          <tr>
            <td>
              <b>Feuer frei</b> – erst ab Kette {P.feuerAbKette} der Seite, Salve auf den vermuteten Ort
            </td>
            <td className="z">{K.feuer}</td>
          </tr>
          <tr>
            <td>
              <b>Scheinmeldung</b> – kommt beim Gejagten als abgefangener Funkspruch an
            </td>
            <td className="z">{K.schein}</td>
          </tr>
        </tbody>
      </table>
      <Bild name="jaeger-zug-pc" legende={{ lage: "Kette je Seite, Kontakte, Meldungen.", karte: "Eigene Mittel und vermuteter Ort.", befehle: "Mittel anwählen und Befehle geben; darunter Feuer frei und Scheinmeldung.", bp: "Befehlspunkte.", abgeben: "Befehle abgeben." }} />
      <BildZeile>
        <Bild name="jaeger-befehle-pc" legende={{ sensor: "Sensor senden/schweigen.", bewegen: "Gewählte Bewegung (aufheben).", schein: "Scheinmeldung an.", vorlage: "Text der Scheinmeldung.", bp: "Befehlspunkte." }} />
        <Bild name="jaeger-frist-pc" unter="Frist verpasst: Die KI hat nach Dienstvorschrift gehandelt." />
      </BildZeile>
      <p>Scheinmeldungen gibt es in drei Fassungen: {liste(Object.values(SCHEIN_VORLAGEN).map((v) => `„${v.name}“`))}. Die erste gleicht wortgleich einer echten abgefangenen Meldung.</p>
      <Warnung titel="Feuer frei auf den vermuteten Ort">
        <p>Der Jäger schießt auf den Ort, an dem er das Schiff vermutet. Liegt die Vermutung falsch, ist die Salve verbraucht – und sie kostet Punkte. Der Feuerbefehl kommt deshalb mit Rückfrage.</p>
      </Warnung>
      <Bild name="gejagter-fahrt-handy" legende={{ karte: "Die Fahrt des Gejagten – wie im Einzelspiel.", kette: "Was du über die Kette des Jägers weißt.", ausfuehren: "Befehle abgeben." }} />
      <h3>Wertung</h3>
      <p>
        Der Gejagte bekommt die Wertung seiner Fahrt wie im Einzelspiel. Der Jäger bekommt {P.wertung.sieg} für den Sieg, {P.wertung.treffer} je Treffer auf das Schiff, {P.wertung.fruehProZug} je Zug, den die erste Meldung vor dem Ende lag, und {P.wertung.gespart} je nicht verbrauchtem Aufstellungspunkt; jede Salve ins Leere kostet {P.wertung.insLeere}.
      </p>

      <UJagd />
      <Gemeinsam />

      <H2 id="mehrspieler-ende">Nachbesprechung und Revanche</H2>
      <p>Nach der Partie sehen beide die Nachbesprechung: Ergebnis, die Wertung beider Seiten und – per Umschalter – die Fahrt des Gejagten oder das Lagebild des Jägers Zug für Zug. So sieht der Gejagte, wann der Jäger ihn hatte, und der Jäger, wo das Schiff wirklich fuhr.</p>
      <BildZeile>
        <Bild name="partie-nb-handy" legende={{ ergebnis: "Ergebnis.", wertung: "Wertung beider Seiten.", sicht: "Fahrt des Gejagten oder Lagebild des Jägers." }} />
        <Bild name="partie-nb-jaeger-handy" legende={{ karte: "Lagebild des Jägers: was er wann wusste." }} />
      </BildZeile>
      <p>
        <b>Revanche</b> lädt den anderen mit <b>getauschten Rollen</b> zu einer neuen Partie ein – gleiche Art, Stufe, Frist und Schauplatz. Nimmt er an, beginnt sie sofort – der bisherige Gejagte stellt jetzt die Küste auf.
      </p>
      <BildZeile>
        <Bild name="partie-nb-pc" legende={{ ergebnis: "Ergebnis.", wertung: "Wertung.", revanche: "Revanche anbieten." }} />
        <Bild name="revanche-aufstellung-handy" legende={{ punkte: "Revanche: jetzt Jäger – Aufstellung am Handy.", katalog: "Katalog." }} />
      </BildZeile>

      <H2 id="mehrspieler-bestenliste">Bestenlisten je Art</H2>
      <p>Jede Art hat eigene Bestenlisten, getrennt nach Rolle: „Jäger“ und „Gejagter“, „U-Jäger“ und „U-Boot“; bei „Gemeinsam“ zählen beide Rollen zusammen. Du findest sie unten in der Partienliste. Abgebrochene Partien (etwa nach einer Regeländerung) werden nicht gewertet.</p>
      <Bild name="partien-bestenliste" legende={{ art: "Art wählen; darunter Rolle und Liste." }} breite={90} />
      <Merke titel="Fair bleibt fair">
        <p>Der Server rechnet jeden Zug selbst und schickt jedem nur seine eigene Sicht. Was der andere sieht und befiehlt, erfährst du erst in der Nachbesprechung – auch Mails und Mitteilungen verraten nichts davon.</p>
      </Merke>
      <Tipp titel="Regeln ändern sich">
        <p>Jede Partie merkt sich ihre Regelversion. Ändert ein Update die Regeln, rechnet der Server laufende Partien nach: Bleibt der Verlauf gleich, geht es weiter; sonst endet die Partie ohne Wertung, und beide bekommen Bescheid.</p>
      </Tipp>
    </Kapitel>
  );
}
