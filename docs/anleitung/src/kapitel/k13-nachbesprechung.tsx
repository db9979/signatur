import { Bild, BildZeile, H2, Kapitel, Merke, Tipp } from "../bausteine.tsx";
import { R } from "../daten.ts";

const P = R.score;

export function K13Nachbesprechung() {
  return (
    <Kapitel id="nachbesprechung" nr={13} titel="Nachbesprechung und Gegnersicht lesen" vorspann="Während der Fahrt siehst du nur, was du wissen kannst. Danach wird alles aufgedeckt: jeder Gegner, jeder Würfelwurf, jede Meldung. Das ist die eigentliche Lehre des Spiels.">
      <Bild name="nachbesprechung-pc" legende={{ ergebnis: "Ergebnis: erfüllt, gescheitert oder versenkt.", rang: "Rang der Fahrt.", punkte: "Punkte mit Aufschlüsselung.", karte: "Karte aus Gegnersicht.", regler: "Schieberegler: Gesamtbild oder Zug für Zug." }} />
      <H2 id="nb-wertung">Rang und Punkte</H2>
      <table>
        <thead>
          <tr>
            <th>Rang</th>
            <th>Bedingung</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>Schatten</b>
            </td>
            <td>Auftrag erfüllt, keine Kette stieg je über „Erfassen“.</td>
          </tr>
          <tr>
            <td>
              <b>Lotse</b>
            </td>
            <td>Auftrag erfüllt, kein Treffer und kein gegnerischer Angriff.</td>
          </tr>
          <tr>
            <td>
              <b>Kommandant</b>
            </td>
            <td>Auftrag erfüllt – mit Gefecht.</td>
          </tr>
          <tr>
            <td>
              <b>Entdeckt</b>
            </td>
            <td>Auftrag nicht erfüllt (Zeit abgelaufen, Versorger verloren …).</td>
          </tr>
          <tr>
            <td>
              <b>Versenkt</b>
            </td>
            <td>Das Schiff ist gesunken.</td>
          </tr>
        </tbody>
      </table>
      <p>Die Punkte setzen sich so zusammen:</p>
      <ul>
        <li>Auftrag erfüllt: +{P.goal}</li>
        <li>je übrigem Zug: +{P.perTurnLeft}</li>
        <li>je Rumpfpunkt am Ende: +{P.perHull}</li>
        <li>je Zug, in dem keine Kette über 0 stand: +{P.perQuietTurn}</li>
        <li>je abgefeuertem Abwehrmittel: −{P.perDefense}</li>
      </ul>

      <H2 id="nb-gesamtbild">Das Gesamtbild</H2>
      <p>Ganz oben steht, was am Ende zählt. Darunter liest du die Fahrt in drei Blicken:</p>
      <BildZeile>
        <Bild name="nb-verraeter" unter="Welche Signatur hat dich verraten? Anteil je Signatur an allen Kontakten." breite={80} />
        <Bild name="nb-kettenverlauf" unter="Kettenverlauf: höchster Stand je Zug und Seite." breite={80} />
      </BildZeile>
      <BildZeile>
        <Bild name="nb-wahre-lage" unter="Wahre Lage: alle Gegner – auch die, die der Lagebrief verschwiegen oder erfunden hat." breite={80} />
        <Bild name="nb-wetter-verlauf" unter="Wetterverlauf der ganzen Fahrt." breite={80} />
      </BildZeile>
      <p>Auf der Karte siehst du die wahren Orte aller Gegner (klare Marken), wo der Gegner dich vermutete und wo Fehlmeldungen lagen.</p>

      <H2 id="nb-zugfuerzug">Zug für Zug: die Gegnersicht</H2>
      <p>Mit dem Schieberegler oder den Pfeilen gehst du die Fahrt Zug für Zug durch. Für jeden Zug zeigt das Spiel:</p>
      <ul>
        <li>die Orte aller Gegner und deinen Weg,</li>
        <li>
          jeden <b>Würfelwurf</b> mit seiner Wahrscheinlichkeit – Kontakt rot, Fehlwurf grau – und welche Signatur und Entfernung zählten,
        </li>
        <li>jede Meldung, auch Fehlmeldungen von Fischern und Frachtern,</li>
        <li>den Kettenstand jeder Seite und wo sie dich vermutete.</li>
      </ul>
      <Bild name="gegnersicht-pc" legende={{ titel: "Welcher Zug gerade gezeigt wird.", regler: "Schieberegler: Gesamtbild, Zug 1 … n.", karte: "Lage dieses Zugs aus Gegnersicht.", wuerfe: "Würfe dieses Zugs mit Wahrscheinlichkeit.", kette: "Kette jeder Seite nach diesem Zug." }} />
      <Merke titel="So liest du die Nachbesprechung">
        <ol>
          <li>Wann stieg die Kette zuerst? Welcher Sensor, welche Signatur?</li>
          <li>Hätte eine andere Haltung in diesem Zug den Wurf verhindert (Bug zeigen, still, langsamer)?</li>
          <li>Was stand im Lagebrief falsch – und hättest du es merken können?</li>
        </ol>
      </Merke>
      <Tipp titel="Teilen">
        <p>„Teilen“ erzeugt einen kurzen Text mit Mission, Zügen, Treffern, höchster Kette und Punkten – zum Vergleichen mit anderen. Mit Konto kannst du Tagesfahrten und Fahrten mit festem Startwert auch einreichen (Kapitel 15).</p>
      </Tipp>
    </Kapitel>
  );
}
