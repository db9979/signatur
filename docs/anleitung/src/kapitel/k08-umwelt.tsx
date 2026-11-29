import { Begriff, Bild, H2, Kapitel, Merke, Tipp } from "../bausteine.tsx";
import { R, THEATER_KEYS, pct, sgn, theaterName } from "../daten.ts";

const W = R.weather;
const O = R.open;

export function K08Umwelt() {
  return (
    <Kapitel id="umwelt" titel="Umwelt und Wetter" vorspann="Nacht, Dunst und Seegang verstecken dich – oder verraten dich, wenn das Radar plötzlich doppelt so weit reicht. Wer das Wetter liest, fährt mit ihm.">
      <H2 id="umwelt-lagen">Tag, Nacht und Wetter</H2>
      <table>
        <thead>
          <tr>
            <th>Lage</th>
            <th>Wirkung</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>Nacht</b>
            </td>
            <td>
              Sicht {sgn(R.night.enemySicht)} für alle Gegner; deine eigene Sichtweite {sgn(R.night.ownSight)}. Abdunkeln wirkt nur nachts (Sicht {sgn(R.darken.sicht)}).
            </td>
          </tr>
          <tr>
            <td>
              <b>Dunst</b>
            </td>
            <td>
              Sicht {sgn(W.dunst.sicht)}, IR {sgn(W.dunst.ir)}; deine eigene Sichtweite −1.
            </td>
          </tr>
          <tr>
            <td>
              <b>Seegang hoch</b>
            </td>
            <td>
              Radar {sgn(W.seegang.radar)} (Wellen werfen selbst Radarechos), Akustik {sgn(W.seegang.akustik)} (Rauschen). Höchstens Marschfahrt.
            </td>
          </tr>
          <tr>
            <td>
              <b>Überreichweite</b>
            </td>
            <td>
              Radarreichweiten +{W.ducting.radarRange} Felder – <b>für beide Seiten</b>: Küstenradar, Aufklärer, Schnellboot und dein eigenes Radar. In der Fachsprache „Ducting“: Luftschichten leiten die Radarwellen über die Kimm hinaus.
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        Zu Beginn ist das Wetter mit {pct(W.start.klar)} klar, mit {pct(W.start.dunst)} dunstig, mit {pct(W.start.seegang)} stürmisch und mit {pct(W.start.ducting)} herrscht Überreichweite. Eine Fahrt beginnt mit {pct(R.night.chance)} bei Nacht. Im Lauf der Fahrt wechselt das Wetter höchstens zweimal (kein Wechsel {pct(W.changes[0]!)}, einer {pct(W.changes[1]!)}, zwei {pct(W.changes[2]!)}), frühestens in Zug {W.changeFrom} und spätestens in Zug {W.changeTo}. Etwa jeder dritte Wechsel ({pct(W.dayNightShare)}) ist eine Dämmerung – Tag wird Nacht oder umgekehrt.
      </p>
      <H2 id="umwelt-vorhersage">Die Vorhersage</H2>
      <p>
        Der Lagebrief nennt eine <Begriff>Vorhersage</Begriff>: was beim Auslaufen herrscht und wann sich etwas ändert. Sie ist ehrlich, aber unscharf: Der Zeitpunkt ist ein Bereich von einigen Zügen um den wahren Wechsel, und mit {pct(W.forecastMiss)} nennt sie zwei mögliche Wetter („Dunst oder Seegang“). Die Kopfzeile zeigt dir immer das Wetter, das gerade herrscht.
      </p>
      <Tipp>
        <p>Kommt laut Vorhersage die Nacht, lohnt es sich manchmal, einen Zug zu warten und die gefährliche Strecke im Dunkeln zu fahren. Kommt Überreichweite, ist frei gesendetes Radar doppelt gefährlich – dann lieber still.</p>
      </Tipp>

      <H2 id="umwelt-gelaende">Gelände</H2>
      <ul>
        <li>
          <b>Tiefwasser</b> (dunkelblau): Hier geht Äußerste Fahrt, hier kann das U-Boot tief tauchen, hier lauern gegnerische U-Boote.
        </li>
        <li>
          <b>Flachwasser</b> (hell): Minen möglich, höchstens Marschfahrt, U-Boote können nicht tief tauchen.
        </li>
        <li>
          <b>Engstelle</b> (gestreift): schmale Durchfahrt; gegnerische U-Boote und U-Jagd-Fregatten lauern gern davor.
        </li>
        <li>
          <b>Land</b>: nicht befahrbar, verdeckt Sicht und Radar dahinter (Abschattung). Gegen Flugzeuge, Satelliten und Funkpeilung hilft Land nicht.
        </li>
      </ul>

      <H2 id="umwelt-schicht">Sprungschicht</H2>
      <p>
        Unter Wasser gibt es manchmal eine <Begriff>Sprungschicht</Begriff>: eine Grenze zwischen warmem und kaltem Wasser, an der Schall abgelenkt wird. Ein U-Boot, das tief darunter fährt, ist für das Sonar von Schiffen um {-R.sub.layerAkustik} Punkte leiser. Ob es eine Schicht gibt, steht im Lagebrief. Wie oft es sie gibt: {THEATER_KEYS.map((t) => `${theaterName(t)} ${pct(R.theaters[t].layer)}`).join(", ")}.
      </p>

      <H2 id="umwelt-offen">Offene See: Deckung statt Land</H2>
      <p>
        Auf dem Schauplatz „Offene See“ ({R.theaters.offen.place}) ist fast kein Land. Ein Zug dauert hier einige Stunden, ein Feld sind viele Seemeilen. Verstecken musst du dich anders:
      </p>
      <Bild
        name="offen-fahrt-pc"
        legende={{
          regen: `Regenschauer (${O.fronts}, Radius ${O.frontRadius}): darin Radar ${sgn(O.rain.radar)}, Sicht ${sgn(O.rain.sicht)}, IR ${sgn(O.rain.ir)}; sie ziehen jeden Zug ein Feld weiter.`,
          frachter: `Handelsschiffe (${O.freighters}) auf dem Schifffahrtsweg: im Umkreis von 1 Feld Radar ${sgn(O.shadow.radar)}, Sicht ${sgn(O.shadow.sicht)}, Akustik ${sgn(O.shadow.akustik)} („Handelsschiff-Schatten“).`,
          weg: "Schifffahrtsweg: zwei Reihen, auf denen die Handelsschiffe ost- bzw. westwärts fahren.",
          schall: `Schallbereiche (${O.soundZones}): gut tragend Akustik +1, schlecht tragend −1.`,
          auftrag: "Auftrag und verbleibende Züge.",
          plan: "Überflugplan des Aufklärungssatelliten.",
        }}
      />
      <ul>
        <li>
          <b>Handelsschiffe als Köder:</b> Gegnerische Sensoren würfeln auch gegen Handelsschiffe. Ein Treffer wird nur in {pct(O.decoyTrack)} der Fälle als Handelsschiff erkannt, sonst als Kontakt gemeldet – die Kette folgt dann dem falschen Schiff, und Schüsse gehen daneben.
        </li>
        <li>
          <b>Satellit:</b> Er überfliegt die Karte {O.satellite.passes}-mal zu bekannten Zügen, immer auf demselben Streifen (mittlere Spalte ±{O.satellite.halfWidth}). Der Plan steht im Lagebrief. Im Überflugzug den Streifen meiden!
        </li>
        <li>
          <b>Weite Augen:</b> Der Seefernaufklärer sucht hier mit Radius {O.aircraftRange} und fliegt {O.aircraftSpeed} Felder je Zug; die Funkpeilung hört frei gesendetes Radar auf {R.units.funkpeil.range} Felder.
        </li>
      </ul>
      <Bild name="offen-satellit-pc" legende={{ streifen: "Streifen des Satelliten in diesem Zug.", schiff: "Dein Schiff – hier besser nicht im Streifen." }} />
      <Merke>
        <p>Alles, was die Deckung betrifft – Schauer, Handelsschiffe, Schallbereiche, Satellitenplan –, kennst du genau. Plane deinen Weg danach, wo du am Ende des Zugs stehst.</p>
      </Merke>
    </Kapitel>
  );
}
