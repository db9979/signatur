import { Bild, BildZeile, H2, Kapitel, Merke, Tipp, Verweis, Warnung } from "../bausteine.tsx";
import { R, missionName } from "../daten.ts";

const E = R.equipment.items;
const START = ["ram", "entkopplung", "entmag", "tkPlus", "schlepptk"] as const;

export function K02Schnellstart() {
  const summe = START.reduce((s, k) => s + E[k].cost, 0);
  return (
    <Kapitel id="schnellstart" nr={2} titel="Schnellstart in 5 Minuten" vorspann="Deine erste Fahrt, Schritt für Schritt: Korvette, Sund, Durchbruch, Schwierigkeit Leicht. Danach kennst du alles, was du für die meisten Fahrten brauchst.">
      <H2 id="schnell-oeffnen">1. Spiel öffnen</H2>
      <p>
        Signatur läuft im Browser – am Handy und am PC. Beim ersten Öffnen fragt das Spiel, ob du die geführte <b>Einführung</b> möchtest. Sie dauert wenige Minuten und zeigt die Knöpfe direkt im Spiel. Du kannst sie auch überspringen und dieser Anleitung folgen.
      </p>
      <Bild name="neu-an-bord-handy" legende={{ einfuehrung: "Einführung starten: geführte erste Fahrt.", nein: "Überspringen – die Einführung findest du später im Menü (⚙)." }} />
      <Tipp titel="Wie eine App">
        <p>Am Handy kannst du das Spiel über das Teilen-Menü des Browsers „zum Home-Bildschirm hinzufügen“. Dann startet es wie eine App und läuft auch ohne Netz. Dein Spielstand bleibt im Browser gespeichert.</p>
      </Tipp>

      <H2 id="schnell-waehlen">2. Fahrt wählen</H2>
      <p>
        Unter <b>Freie Fahrt</b> wählst du <b>Korvette</b>, den Schauplatz <b>Sund</b>, die Mission <b>{missionName("durchbruch")}</b> und die Schwierigkeit <b>Leicht</b>. Das Feld <b>Startwert</b> ist schon mit einem Zufallswort gefüllt – lass es so. Dann tippst du auf <b>Lagebrief</b>.
      </p>
      <Bild name="start-pc" legende={{ frei: "Freie Fahrt: Schiff, Schauplatz, Mission, Schwierigkeit und Startwert wählen – darunter (hier nicht mehr im Bild) der Knopf „Lagebrief“." }} />

      <H2 id="schnell-lagebrief">3. Lagebrief lesen</H2>
      <p>
        Der <b>Lagebrief</b> zeigt die Karte mit den <b>vermuteten</b> Gegnern als Marken und eine Wettervorhersage. Auf Leicht stimmt alles, was dort steht. Auf Normal ist {R.brief.errors.normal === 1 ? "eine Angabe" : `${R.brief.errors.normal} Angaben`} falsch, auf Schwer sind es {R.brief.errors.schwer} – entweder fehlt ein Gegner, oder einer ist erfunden.
      </p>
      <Bild name="lagebrief-handy" legende={{ karte: "Karte mit vermuteten Gegnern (gestrichelt, mit „?“).", text: "Lagetext: wer wo vermutet wird.", verlass: "Wie verlässlich der Lagebrief ist.", vorhersage: "Wettervorhersage für die Fahrt.", weiter: "Weiter zur Ausrüstung." }} />

      <H2 id="schnell-ausruestung">4. Ausrüstung wählen</H2>
      <p>
        Du hast <b>{R.equipment.points} Punkte</b>. Für die erste Fahrt ist diese Mischung gut: {START.map((k) => `${E[k].name} (${E[k].cost})`).join(", ")} – zusammen {summe} Punkte. Sie macht dein Schiff leiser und unauffälliger und gibt dir Reserven gegen Flugkörper und Torpedos. Tippe danach auf <b>Auslaufen</b>.
      </p>
      <Bild name="ausruestung-handy" legende={{ punkte: "Noch freie Punkte.", gewaehlt: "Gewählte Ausrüstung ist hervorgehoben.", gesperrt: "Zu teuer für die restlichen Punkte: gesperrt.", auslaufen: "Auslaufen – die Fahrt beginnt." }} />

      <H2 id="schnell-zug">5. Der erste Zug</H2>
      <ol className="schritte">
        <li>
          Wähle unten <b>Fahrt: Marsch</b> ({R.speeds.marsch} Felder je Zug) und <b>Abstrahlung: Still</b> – dein Radar ist dann aus, und niemand kann es hören.
        </li>
        <li>Tippe auf der Karte ein hell markiertes Feld Richtung Ziel an. Der geplante Weg erscheint als Linie.</li>
        <li>
          Tippe auf <b>Zug ausführen</b>. Die Gegenseite würfelt, bewegt sich und meldet – und du bekommst eine kurze <b>Rückmeldung</b>, was in diesem Zug passiert ist.
        </li>
      </ol>
      <BildZeile>
        <Bild name="fahrt-handy" unter="Fahrt am Handy: Karte oben, Kette, Aktionsleiste unten." />
        <Bild name="rueckmeldung" unter="Rückmeldung nach dem Zug." breite={80} />
      </BildZeile>

      <H2 id="schnell-weiter">6. Weiterfahren und auf die Kette achten</H2>
      <p>
        Über der Karte steht die <b>Kette des Gegners</b>: Solange dort „ruhig“ steht, weißt du von keinem Kontakt. Erscheint eine Warnung („Vorsicht“, „Gefahr“, „Anflug“), zeigt das Spiel unter <b>Was hilft jetzt?</b> passende Gegenmittel – ein Tipp darauf stellt sie für den nächsten Zug ein. Mehr dazu in <Verweis ziel="kette">Kapitel 6</Verweis>.
      </p>
      <Merke titel="Faustregeln für die erste Fahrt">
        <ul>
          <li>Abstrahlung „Still“, solange du nicht selbst sehen musst.</li>
          <li>Marschfahrt; Äußerste Fahrt nur, wenn du schnell aus einem Gebiet heraus musst.</li>
          <li>Land zwischen dich und vermutete Radare bringen.</li>
          <li>Nach einer Warnung „Melden“ einen Haken schlagen: mindestens {R.haken.minHex} Felder mit kräftigem Kurswechsel.</li>
        </ul>
      </Merke>
      <Warnung titel="Zeit im Blick">
        <p>Die Zugzahl ist begrenzt (im Sund {R.missions.durchbruch.turns} Züge). Wer nur schleicht, kommt nicht an. Die Kopfzeile zeigt, wie viele Züge noch bleiben.</p>
      </Warnung>

      <H2 id="schnell-nachbesprechung">7. Nachbesprechung</H2>
      <p>
        Am Ziel (oder wenn die Zeit abläuft oder das Schiff sinkt) folgt die <b>Nachbesprechung</b>: Rang, Punkte und die Karte aus Sicht des Gegners. Hier siehst du, wer dich wann bemerkt hat und welche Signatur dich verraten hat. Lies sie – sie ist der schnellste Weg, besser zu werden (<Verweis ziel="nachbesprechung">Kapitel 13</Verweis>).
      </p>
      <Bild name="nachbesprechung-handy" legende={{ ergebnis: "Ergebnis der Fahrt.", rang: "Rang.", punkte: "Punkte und wie sie entstehen." }} />
    </Kapitel>
  );
}
