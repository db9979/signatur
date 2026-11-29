import { Bild, BildZeile, H2, KapVerweis, Kapitel, Tipp } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { KURZ, KURZ_KEYS, NEU } from "../daten.ts";

export function K03Tour() {
  return (
    <Kapitel id="tour" titel="Bildschirm-Tour: Handy und PC" vorspann="Alle Bildschirme auf einen Blick. Die roten Nummern im Bild gehören zu den Erklärungen daneben. Am Handy liegt alles untereinander, am PC nebeneinander – die Bedienung ist dieselbe.">
      <H2 id="tour-start">Startseite</H2>
      <p>
        Auf der Startseite wählst du, was du spielen möchtest: die <b>nächste Fahrt</b>, die dir die Laufbahn vorschlägt, die Tagesfahrt (für alle gleich), einen Feldzug mit mehreren Fahrten oder eine freie Fahrt nach deiner Wahl. Läuft gerade eine Fahrt, steht ganz oben „Fahrt fortsetzen“; nach dem Neuladen öffnet das Spiel eine laufende Fahrt direkt.
      </p>
      <Bild
        name="start-pc"
        legende={{
          laufbahn: `Laufbahn: Dienstgrad, Erfahrung und der Vorschlag für die nächste Fahrt (Kapitel ${kap("modi")}).`,
          tagesfahrt: "Tagesfahrt: jeden Tag eine neue Fahrt, für alle gleich.",
          feldzug: "Feldzug: mehrere Fahrten mit demselben Schiff, dazwischen die Werft.",
          frei: "Freie Fahrt: Schiff, Schauplatz, Mission, Stufe und Startwert selbst wählen. „Zuklappen“ zeigt nur die Zusammenfassung.",
          art: "Art der Fahrt: Normale Fahrt oder Schnellfahrt (kleine Karte, wenige Züge).",
          lagebrief: "Zum Lagebrief.",
          bestenliste: "Bestenliste (mit Konto).",
          konto: "Anmelden oder Konto öffnen.",
          auszeichnungen: "Auszeichnungen und Statistik deiner Fahrten.",
          anleitung: "Diese Anleitung als PDF.",
          menue: "Menü (☰).",
        }}
      />
      <BildZeile>
        <Bild name="start-handy-unten" legende={{ feldzug: "Noch gesperrt: Das Schloss nennt den Dienstgrad, ab dem es offen ist.", bestenliste: "Bestenliste.", konto: "Konto.", auszeichnungen: "Auszeichnungen & Statistik.", anleitung: "Anleitung (PDF).", frei: "Freie Fahrt, zugeklappt." }} />
        <Bild name="frei-gesperrt-handy" legende={{ art: "Schnellfahrt wählen.", korvette: "Gewähltes Schiff.", gesperrt: "Gesperrt (🔒 ab …) – mit „Alles freischalten“ trotzdem spielbar." }} />
      </BildZeile>

      <H2 id="tour-menue">Menü, Rückwege und Rückfragen</H2>
      <p>
        Oben rechts öffnet <b>☰</b> das Menü: die Seiten (Start, Laufbahn, Partien, Bestenliste, Auszeichnungen & Statistik, Konto), die <b>Einstellungen</b> und die <b>Hilfe</b> (Einführung, kurze Einführungen, Kurzanleitung, Was ist neu, Bedienhinweise, Tastenkürzel, Anleitung). Während einer Fahrt steht ganz unten abgesetzt <b>Fahrt abbrechen</b>. Unter allem stehen die Version und wo dein Spielstand liegt.
      </p>
      <BildZeile>
        <Bild name="menue-handy" legende={{ seiten: "Seiten des Spiels; die aktuelle ist hervorgehoben.", laufbahn: "Laufbahn mit allen Dienstgraden.", konto: "Konto oder Anmelden.", einstellungen: "Einstellungen (eigene Ansicht im Menü).", einfuehrung: "Einführung erneut starten.", anleitung: "Anleitung als PDF." }} />
        <Bild name="rueckfrage-handy" legende={{ rueckfrage: "Rückfrage vor allem, was sich nicht rückgängig machen lässt.", ja: "Bestätigen (rot): Die Fahrt wird verworfen.", nein: "Abbrechen: weiterfahren." }} />
      </BildZeile>
      <ul>
        <li>
          <b>Rückwege:</b> Jede Seite hat oben links einen Rückweg „◀ …“ zur Seite darüber (z. B. „◀ Start“, „◀ Konto“, in den Einstellungen „◀ Menü“).
        </li>
        <li>
          <b>Zurück-Taste:</b> Die Zurück-Taste von Android oder des Browsers schließt zuerst, was offen ist (Blatt, Tafel, Bildkarte, Menü), und wechselt erst dann die Seite. Aus einer laufenden Fahrt heraus fragt das Spiel „Zum Start?“ – die Fahrt bleibt gespeichert und lässt sich fortsetzen.
        </li>
        <li>
          <b>Rückfragen:</b> Was sich nicht rückgängig machen lässt, fragt vorher nach: Fahrt abbrechen (zählt als abgebrochen), eine laufende Fahrt durch eine neue ersetzen, einen Feldzug verwerfen.
        </li>
      </ul>

      <H2 id="tour-hilfe">Hilfe im Spiel: Einführungen und „Was ist neu“</H2>
      <p>
        Triffst du etwas zum ersten Mal, erklärt eine <b>kurze Einführung</b> in wenigen Schritten das Wichtigste – direkt neben dem Element, um das es geht. Sie lässt sich überspringen und erscheint je Thema nur einmal; im Menü unter <b>Hilfe → Kurze Einführungen</b> rufst du jede wieder auf. Mit Konto merkt sich das Spiel auf allen Geräten, welche du schon gesehen hast.
      </p>
      <table className="ganz">
        <thead>
          <tr>
            <th>Einführung</th>
            <th>Schritte</th>
          </tr>
        </thead>
        <tbody>
          {KURZ_KEYS.map((k) => (
            <tr key={k}>
              <td>
                <b>{KURZ[k].name}</b>
              </td>
              <td>{KURZ[k].schritte.map((x) => x.title).join(" · ")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Nach einem Update zeigt <b>Was ist neu</b> einmal kurz, was sich geändert hat (seit der Version, die du zuletzt gesehen hast); im Menü findest du es jederzeit wieder. Zuletzt neu: {NEU.slice(0, 3).map((e) => `${e.version} „${e.titel}“`).join(", ")}.
      </p>
      <BildZeile>
        <Bild name="menue-hilfe-handy" legende={{ einfuehrung: "Geführte Einführung (erste Fahrt).", kurz: "Kurze Einführungen, einzeln abrufbar.", neu: "Was ist neu.", pdf: "Diese Anleitung als PDF." }} />
        <Bild name="was-ist-neu-handy" legende={{ eintrag: "Neuerungen je Version.", ok: "Gut zu wissen – schließen." }} />
      </BildZeile>

      <H2 id="tour-einstellungen">Einstellungen</H2>
      <p>Die Einstellungen öffnest du im Menü. Sie sind in Gruppen geordnet:</p>
      <ul>
        <li>
          <b>Spiel:</b> Lehrmodus (Risiko zusätzlich in Prozent) und <b>Alles freischalten</b> für Erfahrene – gesperrte Inhalte bringen dann aber keine Erfahrung.
        </li>
        <li>
          <b>Klang:</b> Ton (Signale und Kulisse), Vibration, Lautstärke der Signale mit „Hören“, die leise <b>Klangkulisse</b> (Wellen, Maschine, Funk) mit eigener Lautstärke.
        </li>
        <li>
          <b>Darstellung:</b> Erscheinungsbild System, Hell oder Dunkel.
        </li>
        <li>
          <b>Barrierefreiheit:</b> Schriftgröße (Normal, Groß, Sehr groß), hoher Kontrast, Bewegung reduzieren (keine Wellen, kein Gleiten, Angriffe ohne Animation) und ein Modus für Farbsehschwäche (Blau/Orange statt Grün/Rot, dazu Muster und Zeichen). Karte und Lage haben Texte für Bildschirmleser; Warnungen werden angesagt.
        </li>
        <li>
          <b>Daten:</b> anonyme Spieldaten an oder aus, mit „Datenschutz“ zum Nachlesen (<KapVerweis id="konto" ziel="konto-spieldaten" />).
        </li>
      </ul>
      <BildZeile>
        <Bild name="einstellungen-handy" legende={{ zurueck: "„◀ Menü“: zurück ins Menü.", lehrmodus: "Lehrmodus: Wahrscheinlichkeiten in Prozent.", alles: "Alles freischalten.", ton: "Ton an oder aus.", kulisse: "Klangkulisse." }} />
        <Bild name="einstellungen-barriere-handy" legende={{ schrift: "Schriftgröße.", kontrast: "Hoher Kontrast.", bewegung: "Bewegung reduzieren.", farbsehen: "Farbsehschwäche-Modus." }} />
      </BildZeile>

      <H2 id="tour-lagebrief">Lagebrief und Ausrüstung</H2>
      <p>
        Vor jeder Fahrt kommt der Lagebrief: Einsatzbefehl, Karte, vermutete Gegner, Wetter. Tippst du in der Legende auf ein Zeichen, öffnet sich dessen <b>Bildkarte</b> mit allem, was du über diese Einheit wissen musst. Danach verteilst du die Ausrüstungspunkte (<KapVerweis id="ausruestung" />).
      </p>
      <Bild name="lagebrief-pc" legende={{ zurueck: "Rückweg zum Start.", karte: "Karte mit vermuteten Gegnern.", text: "Vermutete Lage.", verlass: "Hinweis, wie viele Angaben falsch sein können.", legende: "Legende: Zeichen antippen öffnet die Bildkarte.", weiter: "Weiter zur Ausrüstung." }} />

      <H2 id="tour-fahrt-handy">Die Fahrt am Handy</H2>
      <p>
        Das ist der Bildschirm, auf dem du die meiste Zeit verbringst. Er ist genau so hoch wie das Handy – nichts scrollt. Oben das schmale <b>Lageband</b>, darunter nach jedem Zug die einzeilige Rückmeldung, dann die Karte über die ganze Resthöhe und unten die schlanke Aktionsleiste.
      </p>
      <Bild
        name="fahrt-handy"
        legende={{
          kopf: "Kopfzeile: Zug von Zügen, Rumpf, Wetter, Vorrat an Abwehrmitteln.",
          kette: "Lageband: Kette des Gegners und die wichtigste Warnung. Antippen öffnet die Tafel „Lage“.",
          auftrag: "Auftragsplakette: Mission (mit Ereignis-Zeichen). Antippen öffnet die Tafel „Auftrag“ mit Einsatzbefehl.",
          karte: "Seekarte: Tiefwasser (dunkel), Flachwasser (hell), Land. Erreichbare Felder sind umrandet.",
          schiff: "Dein Schiff.",
          weg: "Geplanter Weg zum angetippten Feld.",
          legende: "Legende: öffnet das Blatt beim Reiter „Legende“.",
          haltung: "Fahrt und Abstrahlung für den nächsten Zug.",
          massnahmen: "Maßnahmen mit freien Kommandopunkten: öffnet das Blatt.",
          risiko: "Risiko des nächsten Zugs: öffnet das Blatt bei „Signatur & Risiko“.",
          ausfuehren: "Zug ausführen – ohne Ziel „Liegen bleiben“.",
        }}
      />
      <H2 id="tour-blatt">Das Blatt mit Reitern</H2>
      <p>
        Am Handy liegen die Einzelheiten in einem Blatt über der Aktionsleiste (höchstens halb so hoch wie der Bildschirm, die Karte bleibt sichtbar). Es hat drei Reiter: <b>Maßnahmen</b>, <b>Signatur & Risiko</b> und <b>Legende</b>. „Schließen ✕“, nach unten wischen, ein Tipp auf die Karte oder die Zurück-Taste schließt es.
      </p>
      <BildZeile>
        <Bild name="blatt-handy" legende={{ reiter: "Reiter „Signatur & Risiko“.", risiko: "Risiko am Zielfeld je vermutetem Sensor.", signatur: "Signaturleiste: deine sechs Signaturen im nächsten Zug.", schliessen: "Blatt schließen." }} />
        <Bild name="blatt-massnahmen-handy" legende={{ reiter: "Reiter „Maßnahmen“.", kp: "Kommandopunkte dieses Zugs.", ir: "IR-Unterdrückung.", abdunkeln: "Abdunkeln (nachts).", entmag: "Entmagnetisierung (mit Anlage).", heli: "Bordhubschrauber starten.", brand: "Brand bekämpfen." }} />
      </BildZeile>
      <BildZeile>
        <Bild name="blatt-bezug-handy" legende={{ bezug: "Bezugspeilung und Lage: unten im Reiter „Maßnahmen“." }} />
        <Bild name="auftrag-tafel-handy" legende={{ auftrag: "Auftrag mit verbleibenden Zügen.", befehl: "Einsatzbefehl zum Aufklappen.", schliessen: "Tafel schließen (oder Karte antippen)." }} />
      </BildZeile>

      <H2 id="tour-fahrt-pc">Die Fahrt am PC</H2>
      <p>
        Am großen Bildschirm siehst du alles gleichzeitig: links die Lage (Warnungen, Kette, Auftrag, Legende, Rückmeldung und Meldungen), in der Mitte die Karte, rechts die <b>Befehlsspalte</b> in der Reihenfolge, in der ein Zug ausgeführt wird: Fahrt, Abstrahlung, Maßnahmen, Bezugspeilung, dann aufklappbar <b>Signatur & Risiko im nächsten Zug</b> und ganz unten die Risiko-Zeile und der Knopf zum Ausführen. Was du siehst, ist dasselbe wie am Handy, nur nebeneinander – eine Fahrt lässt sich am Handy beginnen und am PC beenden (mit Konto, <KapVerweis id="konto" ziel="konto-abgleich" />).
      </p>
      <Bild
        name="fahrt-pc"
        legende={{
          kopf: "Kopfzeile mit Zug, Rumpf, Wetter und Vorrat.",
          kette: "Kette des Gegners – was du weißt.",
          auftrag: "Auftrag mit Einsatzbefehl.",
          karte: "Seekarte. Mausrad zoomt, Ziehen verschiebt.",
          schiff: "Dein Schiff.",
          weg: "Geplanter Weg.",
          fahrt: "Fahrt (Tasten 1–3).",
          abstrahlung: "Abstrahlung (Tasten Q, W, E).",
          massnahmen: "Maßnahmen mit Kommandopunkten (Taste M).",
          signatur: "Signatur & Risiko: aufklappbar.",
          risiko: "Risiko am Ziel.",
          ausfuehren: "Zug ausführen (Enter).",
          menue: "Menü.",
        }}
      />
      <Bild name="kopfzeile" legende={{ umwelt: "Tag oder Nacht und Wetter (Dunst, Seegang, Überreichweite).", vorrat: "Vorrat: Fla-FK und Täuschkörper-Salven (Täuschk.); beim U-Boot Tiefe, Batterie, Torpedos." }} />

      <H2 id="tour-karte">Karte bedienen</H2>
      <ul>
        <li>
          <b>Ziel wählen:</b> ein umrandetes Feld antippen oder anklicken. Das Spiel plant den kürzesten Weg; Äußerste Fahrt geht nur durch Tiefwasser. Nochmal antippen hebt das Ziel auf.
        </li>
        <li>
          <b>Zoomen:</b> am Handy mit zwei Fingern, am PC mit dem Mausrad. <b>Verschieben:</b> ziehen. <b>Doppeltippen</b> oder „Ganze Karte“ zeigt wieder alles.
        </li>
        <li>
          <b>Marke antippen:</b> wählt sie aus, setzt die Bezugspeilung auf sie und zeigt einen „i“-Knopf. Der öffnet die Bildkarte der Einheit.
        </li>
      </ul>
      <BildZeile>
        <Bild name="marke-gewaehlt-handy" legende={{ info: "„i“: Bildkarte dieser Einheit öffnen.", bezug: "Linie zur Bezugspeilung." }} neben={false} />
        <Bild name="bildkarte-handy" unter="Bildkarte: Aussehen, was sie erkennt, Reichweite, Waffe, was hilft." />
      </BildZeile>
      <Tipp titel="Zeichen lesen">
        <p>Gegner tragen einen roten Innenring, Neutrale (Fischer, Frachter) einen grauen, deine eigenen Schiffe einen grünen. Gestrichelte, blasse Marken mit „?“ sind nur vermutet; klar gezeichnete sind sicher erkannt. Bewegt sich eine Marke (Radar dreht, Flugzeug kreist), weißt du, dass sie gerade aktiv ist.</p>
      </Tipp>

      <H2 id="tour-tastatur">Mit der Tastatur spielen</H2>
      <p>
        Am PC geht die ganze Fahrt ohne Maus. <kbd>?</kbd> oder Menü → Tastenkürzel zeigt die Übersicht. Die <b>Pfeiltasten</b> führen einen Zielrahmen über die erreichbaren Felder, die <b>Leertaste</b> übernimmt das Feld als Ziel, <kbd>Enter</kbd> führt den Zug aus. <kbd>1</kbd>–<kbd>3</kbd> wählen die Fahrt, <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> die Abstrahlung (U-Boot: Tiefe), <kbd>M</kbd> springt zu den Maßnahmen, <kbd>B</kbd> setzt die nächste Marke als Bezugspeilung, <kbd>L</kbd> zeigt die Lage, <kbd>Esc</kbd> hebt Ziel und Marke auf. Mit <kbd>Tab</kbd> erreichst du zuerst die Befehle; „Zu den Befehlen springen“ steht ganz oben.
      </p>
    </Kapitel>
  );
}
