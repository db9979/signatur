import { Bild, BildZeile, H2, Kapitel, Merke, Tipp, Verweis, Warnung } from "../bausteine.tsx";
import { R, missionName, theaterName } from "../daten.ts";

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
      <Bild name="neu-an-bord-handy" legende={{ einfuehrung: "Einführung starten: geführte erste Fahrt.", nein: "Überspringen – die Einführung findest du später im Menü (☰ → Hilfe)." }} />
      <p>
        Die Einführung erklärt jeden Knopf direkt <b>neben dem Element</b>, um das es geht. Den Schritt „Haltung“ musst du selbst ausführen (Abstrahlung „Still“, Fahrt „Schleich“), erst dann geht es weiter. Die Einführung zählt als deine erste Fahrt für die Laufbahn (<Verweis ziel="modi-laufbahn">Kapitel 14</Verweis>).
      </p>
      <Bild name="einfuehrung-handy" legende={{ schritt: "Erklärung mit Schrittzahl, neben dem erklärten Knopf.", weiter: "Weiter zum nächsten Schritt; „Überspringen“ beendet die Einführung." }} />
      <Tipp titel="Wie eine App">
        <p>Am Handy kannst du das Spiel über das Teilen-Menü des Browsers „zum Home-Bildschirm hinzufügen“. Dann startet es wie eine App und läuft auch ohne Netz. Dein Spielstand bleibt im Browser gespeichert – mit Konto auch auf allen deinen Geräten (<Verweis ziel="konto-abgleich">Kapitel 15</Verweis>).</p>
      </Tipp>
      <Tipp titel="Anonyme Spieldaten">
        <p>Beim ersten Start fragt ein Hinweis, ob Signatur nach jeder Fahrt ein paar anonyme Spieldaten schicken darf (Schiff, Mission, Ergebnis, Züge – ohne Konto, ohne IP-Adresse). „Mehr erfahren“ zeigt alle Einzelheiten; abschalten kannst du es jederzeit in den Einstellungen (<Verweis ziel="konto-spieldaten">Kapitel 15</Verweis>).</p>
      </Tipp>

      <H2 id="schnell-waehlen">2. Fahrt wählen</H2>
      <p>
        Als neuer Spieler bist du <b>{R.laufbahn.ranks[0]!.name}</b>: Offen sind zunächst die {R.classes.korvette.name}, der Schauplatz {theaterName("sund")}, die Mission {missionName("durchbruch")}, die Stufen Leicht und Normal, Schnellfahrt und Tagesfahrt. Alles Weitere schaltest du mit Erfahrung frei (<Verweis ziel="modi-laufbahn">Kapitel 14</Verweis>). Die Karte <b>Laufbahn</b> oben auf der Startseite schlägt dir die <b>nächste Fahrt</b> vor – für den Anfang genau die richtige: <b>{missionName("durchbruch")} · {theaterName("sund")} · {R.classes.korvette.name} · Leicht</b>. Tippe auf <b>Diese Fahrt starten</b>.
      </p>
      <Bild name="start-handy" legende={{ laufbahn: "Laufbahn: Dienstgrad und Erfahrung bis zum nächsten.", naechste: "Nächste Fahrt: Vorschlag mit Knopf „Diese Fahrt starten“.", tagesfahrt: "Tagesfahrt: für alle gleich.", menue: "Menü (☰): Seiten, Einstellungen, Hilfe." }} />
      <p>
        Selbst wählen kannst du unter <b>Freie Fahrt</b>: Sie zeigt zugeklappt die aktuelle Wahl (z. B. „Korvette · Sund · Durchbruch · Normal“) und die Art – <b>Normale Fahrt</b> oder <b>Schnellfahrt</b>. „Anpassen ▾“ klappt Schiff, Schauplatz, Mission, Stufe und Startwert auf; gesperrte Inhalte tragen ein Schloss mit dem Dienstgrad, ab dem sie offen sind. „Zum Lagebrief“ startet.
      </p>

      <H2 id="schnell-lagebrief">3. Lagebrief lesen</H2>
      <p>
        Der <b>Lagebrief</b> zeigt die Karte mit den <b>vermuteten</b> Gegnern als Marken und eine Wettervorhersage. Auf Leicht stimmt alles, was dort steht. Auf Normal ist {R.brief.errors.normal === 1 ? "eine Angabe" : `${R.brief.errors.normal} Angaben`} falsch, auf Schwer sind es {R.brief.errors.schwer} – entweder fehlt ein Gegner, oder einer ist erfunden.
      </p>
      <BildZeile>
        <Bild name="lagebrief-handy" legende={{ karte: "Karte mit vermuteten Gegnern (gestrichelt, mit „?“).", legende: "Legende: Zeichen antippen öffnet die Bildkarte.", weiter: "Weiter zur Ausrüstung (bleibt unten stehen)." }} />
        <Bild name="lagebrief-text-handy" legende={{ zurueck: "„◀ Start“: zurück zur Startseite.", text: "Vermutete Lage: wer wo vermutet wird, mit Fehlerhinweis und Vorhersage." }} />
      </BildZeile>
      <p>
        Darüber steht der <b>Einsatzbefehl</b> im Stil eines Funkspruchs: Lage, Auftrag, Durchführung und Besonderes (<Verweis ziel="missionen-befehl">Kapitel 12</Verweis>). Oben links führt „◀ Start“ zurück – so hat jede Seite ihren Rückweg; die Zurück-Taste von Handy und Browser tut dasselbe.
      </p>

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
        <li>Tippe auf der Karte ein umrandetes Feld Richtung Ziel an. Der geplante Weg erscheint als Linie. Ohne Ziel heißt der Knopf <b>Liegen bleiben</b> (in Nebenfarbe): Dann bleibt das Schiff, wo es ist.</li>
        <li>
          Tippe auf <b>Zug ausführen</b>. Die Gegenseite würfelt, bewegt sich und meldet. Nach der Bewegung erscheint unter dem Lageband eine <b>einzeilige Rückmeldung</b>, was in diesem Zug passiert ist; Antippen klappt sie ganz auf.
        </li>
      </ol>
      <BildZeile>
        <Bild name="fahrt-handy" unter="Fahrt am Handy: Lageband oben, Karte, Aktionsleiste unten." />
        <Bild name="liegen-handy" unter="Ohne Ziel: „Liegen bleiben“ in Nebenfarbe." breite={80} />
      </BildZeile>
      <Bild name="rueckmeldung" unter="Rückmeldung nach dem Zug: eine Zeile, Antippen zeigt alles." breite={80} />

      <H2 id="schnell-weiter">6. Weiterfahren und auf die Kette achten</H2>
      <p>
        Über der Karte steht das <b>Lageband</b> mit der <b>Kette des Gegners</b>: Solange dort „keine Hinweise“ steht, weißt du von keinem Kontakt. Erscheint eine Warnung („Vorsicht“, „Gefahr“, „Anflug“), steht sie kurz im Lageband; Antippen öffnet die Tafel <b>Lage</b> mit <b>Was hilft jetzt?</b> – ein Tipp auf ein Gegenmittel stellt es für den nächsten Zug ein. Mehr dazu in <Verweis ziel="kette">Kapitel 6</Verweis>.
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
        Am Ziel (oder wenn die Zeit abläuft oder das Schiff sinkt) folgt die <b>Nachbesprechung</b>: Ergebnis, Rang, Punkte und die Karte aus Sicht des Gegners. Hier siehst du, wer dich wann bemerkt hat und welche Signatur dich verraten hat. Lies sie – sie ist der schnellste Weg, besser zu werden (<Verweis ziel="nachbesprechung">Kapitel 13</Verweis>).
      </p>
      <Bild name="nachbesprechung-handy" legende={{ ergebnis: "Ergebnis der Fahrt.", rang: "Rang.", punkte: "Punkte und wie sie entstehen.", karte: "Karte aus Gegnersicht." }} />
      <p>Ganz oben stehen die <b>Lehren aus der Fahrt</b>: bis zu drei Dinge, die dich am meisten gekostet haben, und ein Lob. Darunter siehst du, wie viel Erfahrung die Fahrt für deine Laufbahn gebracht hat.</p>
    </Kapitel>
  );
}
