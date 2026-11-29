import { Bild, BildZeile, H2, Kapitel, Tipp, Verweis } from "../bausteine.tsx";

export function K03Tour() {
  return (
    <Kapitel id="tour" nr={3} titel="Bildschirm-Tour: Handy und PC" vorspann="Alle Bildschirme auf einen Blick. Die roten Nummern im Bild gehören zu den Erklärungen daneben. Am Handy liegt alles untereinander, am PC nebeneinander – die Bedienung ist dieselbe.">
      <H2 id="tour-start">Startseite</H2>
      <p>Auf der Startseite wählst du, was du spielen möchtest: die Tagesfahrt (für alle gleich), einen Feldzug mit mehreren Fahrten oder eine freie Fahrt nach deiner Wahl.</p>
      <Bild
        name="start-pc"
        legende={{
          tagesfahrt: "Tagesfahrt: jeden Tag eine neue Fahrt, für alle gleich (Kapitel 14).",
          feldzug: "Feldzug: mehrere Fahrten mit demselben Schiff, dazwischen die Werft.",
          frei: "Freie Fahrt: Schiff, Schauplatz, Mission und Schwierigkeit selbst wählen, dann „Lagebrief“.",
          auszeichnungen: "Auszeichnungen und Statistik deiner Fahrten.",
          bestenliste: "Bestenliste (mit Konto).",
          konto: "Anmelden oder Konto öffnen.",
          anleitung: "Diese Anleitung als PDF.",
          menue: "Menü: Einstellungen, Einführung, Kurzanleitung.",
        }}
      />
      <BildZeile>
        <Bild name="start-handy" unter="Startseite am Handy" />
        <Bild name="einstellungen-handy" legende={{ lehrmodus: "Lehrmodus: zeigt Wahrscheinlichkeiten.", ton: "Ton und Vibration.", einfuehrung: "Einführung erneut starten.", anleitung: "Anleitung (PDF) öffnen." }} />
      </BildZeile>

      <H2 id="tour-lagebrief">Lagebrief und Ausrüstung</H2>
      <p>
        Vor jeder Fahrt kommt der Lagebrief: Karte, vermutete Gegner, Wetter. Tippst du in der Legende auf ein Zeichen, öffnet sich dessen <b>Bildkarte</b> mit allem, was du über diese Einheit wissen musst. Danach verteilst du die Ausrüstungspunkte (<Verweis ziel="ausruestung">Kapitel 9</Verweis>).
      </p>
      <Bild name="lagebrief-pc" legende={{ karte: "Karte mit vermuteten Gegnern.", text: "Lagetext.", verlass: "Hinweis, wie viele Angaben falsch sein können.", vorhersage: "Wettervorhersage.", legende: "Legende: Zeichen antippen öffnet die Bildkarte.", weiter: "Weiter zur Ausrüstung." }} />

      <H2 id="tour-fahrt-handy">Die Fahrt am Handy</H2>
      <p>Das ist der Bildschirm, auf dem du die meiste Zeit verbringst. Oben die Lage, in der Mitte die Karte, unten die Aktionsleiste mit allem, was du jeden Zug einstellst.</p>
      <Bild
        name="fahrt-handy"
        legende={{
          kopf: "Kopfzeile: Zug von Zügen, Rumpf, Tag/Nacht und Wetter, Vorrat an Abwehrmitteln.",
          kette: "Kette des Gegners – nur was du wissen kannst. „ruhig“ heißt: keine Hinweise.",
          karte: "Seekarte: Tiefwasser (dunkel), Flachwasser (hell), Land. Erreichbare Felder sind hervorgehoben.",
          schiff: "Dein Schiff.",
          weg: "Geplanter Weg zum angetippten Feld.",
          aktionsleiste: "Aktionsleiste: Fahrt und Abstrahlung für den nächsten Zug.",
          massnahmen: "Öffnet das Details-Blatt mit Signatur, Risiko und Maßnahmen.",
          ausfuehren: "Zug ausführen.",
        }}
      />
      <H2 id="tour-blatt">Das Details-Blatt</H2>
      <p>
        Am Handy liegen die Einzelheiten in einem Blatt, das du über <b>Maßnahmen</b> hochziehst und mit „Ausblenden“ wieder schließt. Am PC stehen sie dauerhaft rechts neben der Karte.
      </p>
      <BildZeile>
        <Bild name="blatt-handy" legende={{ risiko: "Risiko-Vorschau für den nächsten Zug.", signatur: "Signaturleiste: deine sechs Signaturen im nächsten Zug.", bezug: "Bezugspeilung: wohin Bug oder Breitseite zeigen.", griff: "Blatt ausblenden." }} />
        <Bild name="blatt-massnahmen-handy" legende={{ kp: "Kommandopunkte dieses Zugs.", ir: "IR-Unterdrückung.", abdunkeln: "Abdunkeln (nachts).", entmag: "Entmagnetisierung (mit Anlage).", stoeren: "Stören (mit Störsender).", heli: "Bordhubschrauber starten.", geschuetz: "Bordgeschütz.", brand: "Brand bekämpfen." }} />
      </BildZeile>

      <H2 id="tour-fahrt-pc">Die Fahrt am PC</H2>
      <p>Am großen Bildschirm siehst du alles gleichzeitig: links die Karte, rechts Risiko, Signaturleiste, Haltung und Maßnahmen, darunter das Logbuch mit allen Meldungen.</p>
      <Bild
        name="fahrt-pc"
        legende={{
          kopf: "Kopfzeile mit Zug, Rumpf, Wetter und Vorrat.",
          kette: "Kette des Gegners.",
          karte: "Seekarte. Mausrad zoomt, Ziehen verschiebt.",
          schiff: "Dein Schiff.",
          weg: "Geplanter Weg.",
          risiko: "Risiko-Vorschau.",
          signatur: "Signaturleiste.",
          haltung: "Haltung: Fahrt, Abstrahlung, Lage.",
          ausfuehren: "Zug ausführen.",
        }}
      />
      <Bild name="kopfzeile" legende={{ umwelt: "Tag oder Nacht und Wetter (Dunst, Seegang, Überreichweite).", vorrat: "Vorrat: Flugabwehr-Flugkörper (Fla) und Täuschkörper-Salven (Täusch.); beim U-Boot Tiefe, Batterie, Torpedos." }} />

      <H2 id="tour-karte">Karte bedienen</H2>
      <ul>
        <li>
          <b>Ziel wählen:</b> ein hervorgehobenes Feld antippen oder anklicken. Das Spiel plant den kürzesten Weg; Äußerste Fahrt geht nur durch Tiefwasser.
        </li>
        <li>
          <b>Zoomen:</b> am Handy mit zwei Fingern, am PC mit dem Mausrad. <b>Verschieben:</b> ziehen. <b>Doppeltippen</b> oder „Ganze Karte“ zeigt wieder alles.
        </li>
        <li>
          <b>Marke antippen:</b> wählt sie aus, setzt die Bezugspeilung auf sie und zeigt oben links einen „i“-Knopf. Der öffnet die Bildkarte der Einheit.
        </li>
      </ul>
      <BildZeile>
        <Bild name="marke-gewaehlt-handy" legende={{ info: "„i“: Bildkarte dieser Einheit öffnen.", bezug: "Linie zur Bezugspeilung." }} neben={false} />
        <Bild name="bildkarte-handy" unter="Bildkarte: Aussehen, was sie erkennt, Reichweite, Waffe, was hilft." />
      </BildZeile>
      <Tipp titel="Zeichen lesen">
        <p>Gegner tragen einen roten Innenring, Neutrale (Fischer, Frachter) einen grauen, deine eigenen Schiffe einen grünen. Gestrichelte, blasse Marken mit „?“ sind nur vermutet; klar gezeichnete sind sicher erkannt. Bewegt sich eine Marke (Radar dreht, Flugzeug kreist), weißt du, dass sie gerade aktiv ist.</p>
      </Tipp>
    </Kapitel>
  );
}
