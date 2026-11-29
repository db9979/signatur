import { Begriff, Beispiel, Bild, BildZeile, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { KettenGrafik } from "../grafiken.tsx";
import { R, pct, sgn } from "../daten.ts";

const C = R.chain;

export function K06Kette() {
  return (
    <Kapitel id="kette" titel="Die Kette verstehen und brechen" vorspann="Ein Treffer ist das Ende einer langen Kette. Wer versteht, wie der Gegner von „da ist etwas“ zu „Feuer!“ kommt, weiß auch, wo er ihn aufhalten kann.">
      <KettenGrafik />
      <H2 id="kette-glieder">Die fünf Glieder im Einzelnen</H2>
      <table>
        <thead>
          <tr>
            <th className="z">Stand</th>
            <th>Glied</th>
            <th>Was beim Gegner passiert</th>
            <th>Was du davon merkst</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="z">1</td>
            <td>
              <b>Erfassen</b>
            </td>
            <td>Ein Sensor hat einen Kontakt.</td>
            <td>Nur wenn dein ESM den Sensor hört, z. B. „Radar auf 014 tastet“.</td>
          </tr>
          <tr>
            <td className="z">2</td>
            <td>
              <b>Verfolgen</b>
            </td>
            <td>Die Spur wird gehalten. Sensoren allein bringen die Kette höchstens bis hierher.</td>
            <td>„Radar schaltet auf Verfolgung“ – Warnstufe Gefahr.</td>
          </tr>
          <tr>
            <td className="z">3</td>
            <td>
              <b>Melden</b>
            </td>
            <td>Die Spur geht an einen Schützen (Batterie, Schnellboot, Zerstörer …) – mit dem Ort zum Zeitpunkt der Meldung.</td>
            <td>Mit etwas Glück ({pct(C.interceptChance)}) fängst du den Funkspruch ab.</td>
          </tr>
          <tr>
            <td className="z">4</td>
            <td>
              <b>Zuweisen</b>
            </td>
            <td>Der Schütze hat dich in Reichweite und eine Meldung, die höchstens {C.reportMaxAge} Zug alt ist: Feuerlösung.</td>
            <td>Dein ESM hört das Feuerleitradar.</td>
          </tr>
          <tr>
            <td className="z">5</td>
            <td>
              <b>Wirkung</b>
            </td>
            <td>Abschuss – im Zug nach dem Zuweisen, wenn die Spur noch steht.</td>
            <td>„ANFLUG!“ mit Zahl und Richtung der Flugkörper.</td>
          </tr>
        </tbody>
      </table>
      <H2 id="kette-regeln">Wie die Kette steigt und fällt</H2>
      <ul>
        <li>Jeder Zug mit Kontakt bringt die Kette einen Schritt weiter. Haben mehrere Sensoren derselben Seite Kontakt, sind bis zu {C.maxSensorSteps} Schritte in einem Zug möglich.</li>
        <li>Ist ein Schütze im Spiel, wird im selben Zug gemeldet: Aus „Verfolgen“ wird sofort „Melden“.</li>
        <li>
          <Begriff>Kettensprung</Begriff>: Steigt die Kette in einem Zug um zwei oder mehr Glieder (mehrere Sensoren mit Kontakt, Meldung im selben Zug), erklärt die Warnung den Sprung mit „Kettensprung: …“ – so siehst du, wer dich gleich doppelt erwischt hat.
        </li>
        <li>
          Hat <b>kein</b> Sensor einer Seite Kontakt, fällt ihre Kette um 1 – die Spur verblasst. Ab „Melden“ trägt eine frische Meldung die Kette allerdings noch einen Zug lang ohne neuen Kontakt.
        </li>
        <li>
          Peilungen ohne Ort (etwa von der Peilstation bei Abstrahlung unter {R.sensors.peilstation.fixFrom}) bringen die Kette höchstens bis „{["", "Erfassen", "Verfolgen"][C.peilCap]}“. Für eine Meldung braucht der Gegner einen Ort.
        </li>
        <li>Nach einem Abschuss bleibt die Feuerlösung stehen (Stand {C.afterLaunch}): Bleibst du, wo du bist, kommt der nächste Anflug schnell.</li>
        <li>
          Jede gegnerische <Begriff>Seite</Begriff> führt ihre eigene Kette, z. B. „Küste“ (alle Landstationen, Schnellboote, Flugzeuge) und „U-Boot“. Die Anzeige zeigt jede Seite in einer eigenen Zeile.
        </li>
      </ul>

      <H2 id="kette-anzeige">Die Kettenanzeige und die Warnstufen</H2>
      <p>
        Die Anzeige zeigt <b>nur, was du wissen kannst</b>: Peilungen, abgefangene Meldungen, Feuerleitradar, Anflüge. Was du nur vermutest, ist gestreift und blass; was du sicher weißt, ist voll gefärbt. Daraus ergibt sich die <Begriff>Warnstufe</Begriff>:
      </p>
      <ul>
        <li>
          <b>Hinweis</b> (grau) – „<Begriff>tastet</Begriff>“: Dein ESM hört einen Sender in Reichweite, etwa „Sensor auf 043 tastet – kein Kontakt“. Er hat dich nicht erfasst; das ist nur ein Fingerzeig, kein Kettenglied.
        </li>
        <li>
          <b style={{ color: "#a37f2c" }}>Vorsicht</b> – ab „Erfassen“: Jemand schaut in deine Richtung.
        </li>
        <li>
          <b style={{ color: "#a8321f" }}>Gefahr</b> – ab „Verfolgen“: Du wirst gehalten, bald gemeldet oder schon beschossen.
        </li>
        <li>
          <b style={{ color: "#d0241a" }}>Anflug</b> – „Wirkung“: Flugkörper oder Torpedo sind unterwegs.
        </li>
      </ul>
      <Bild name="kette-panel" breite={120} unter="Kette des Gegners am PC: je Seite fünf Glieder, rechts Warnstufe und Peilung." />
      <p>
        Am Handy steht die Kette im <b>Lageband</b> über der Karte: fünf Punkte für die Glieder und daneben kurz die wichtigste Warnung mit ihrer Stufe. Das Band färbt sich mit der Warnstufe. Ein Tipp darauf öffnet die Tafel <b>Lage</b> mit allen Warnungen und der vollen Kette; ein Tipp auf die Karte schließt sie wieder.
      </p>
      <BildZeile>
        <Bild name="warnung-band-handy" legende={{ kette: "Kette: fünf Glieder, gefüllt bis zum bekannten Stand.", warnung: "Wichtigste Warnung mit Stufe; „+1“ heißt: eine weitere Warnung." }} neben={false} />
        <Bild name="warnung-handy" legende={{ warnung: "Warnung mit Erklärung.", hilfe: "„Was hilft jetzt?“: Antippen stellt das Gegenmittel ein.", kette: "Volle Kette jeder Seite." }} />
      </BildZeile>
      <Warnung titel="Was du nicht siehst">
        <p>„Keine Hinweise“ heißt nur: Du weißt von nichts. Ein stilles U-Boot oder ein Fischer sendet nichts – deren Kontakt merkst du oft erst, wenn es zu spät ist. Die Nachbesprechung zeigt, was wirklich los war.</p>
      </Warnung>

      <H2 id="kette-hilfe">„Was hilft jetzt?“</H2>
      <p>
        Zu jeder Warnung schlägt das Spiel passende Gegenmittel vor, abhängig von der Stufe, deiner Ausrüstung und deinen Kommandopunkten. Ein Tipp auf einen Vorschlag stellt ihn für den nächsten Zug ein; Vorschläge, die gerade nicht gehen, sind mit Grund ausgegraut.
      </p>
      <Bild name="warnung-ausschnitt" breite={110} unter="Warnung mit Gegenmitteln zum Antippen." />

      <H2 id="kette-brechen">Jedes Glied brechen</H2>
      <table>
        <thead>
          <tr>
            <th>Glied</th>
            <th>Gegenmittel</th>
            <th>Preis</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Erfassen</td>
            <td>Signaturen senken (Haltung, Ausrüstung), Land zwischen dich und den Sensor bringen, Abstand halten, Wetter und Nacht nutzen.</td>
            <td>Zeit, Weg</td>
          </tr>
          <tr>
            <td>Verfolgen</td>
            <td>
              Stören: Kette {sgn(R.equipment.jam.chain)} gegen Radarsensoren. Oder den Kontakt einfach abreißen lassen: still, langsam, hinter Land.
            </td>
            <td>{R.equipment.jam.kp} KP, Abstrahlung {R.equipment.jam.abstrahlung}</td>
          </tr>
          <tr>
            <td>Melden</td>
            <td>
              <b>Haken schlagen</b> (siehe unten); Schnellboot oder Fischer mit dem Bordgeschütz ausschalten.
            </td>
            <td>Weg bzw. {R.gun.kp} KP und Sicht {sgn(R.gun.sicht)}</td>
          </tr>
          <tr>
            <td>Zuweisen</td>
            <td>
              Abstrahlung <b>Still</b> und Kurswechsel um mindestens {R.assignBreak.minTurnDeg}° – die Feuerlösung bricht.
            </td>
            <td>Warnzeit wird kurz</td>
          </tr>
          <tr>
            <td>Wirkung</td>
            <td>Abwehr: Fla-FK, Täuschkörper, Nahbereich; gegen Torpedos ausweichen (Kapitel {kap("abwehr")}).</td>
            <td>Vorrat, Glück</td>
          </tr>
        </tbody>
      </table>

      <H2 id="kette-haken">Haken schlagen</H2>
      <p>
        Eine Meldung enthält deinen Ort <b>zum Zeitpunkt der Meldung</b>. Fährst du im Zug danach mindestens <b>{R.haken.minHex} Felder</b> mit einer Kursänderung von mindestens <b>{R.haken.minTurnDeg}°</b>, passt die Meldung nicht mehr: Sie ist wertlos, und die Kette fällt auf „Verfolgen“ zurück. Das Spiel zeigt dir in der Warnung, welche Felder dafür in Frage kommen.
      </p>
      <Beispiel titel="Haken in der Praxis">
        <p>
          Du fährst nach Norden, die Kette der Küste springt auf „Melden“. Im nächsten Zug fährst du {R.haken.minHex} Felder nach Südosten statt weiter nach Norden ({R.haken.minTurnDeg}° oder mehr). Die Batterie hat jetzt einen falschen Ort; eine Salve auf diesen Ort ginge daneben. Danach drehst du wieder auf Kurs – meist in Deckung.
        </p>
      </Beispiel>
      <Merke>
        <p>Je früher du die Kette brichst, desto billiger ist es. Gegen „Erfassen“ hilft eine Haltung, die nichts kostet. Gegen „Wirkung“ hilft nur noch Vorrat – und Glück.</p>
      </Merke>
      <Tipp titel="Fehlmeldungen">
        <p>Küstenfischer und Handelsschiffe melden manchmal falsch (ein falsches Feld in der Nähe). Schießt die Küste auf so eine Meldung, gehen die Flugkörper daneben, wenn der gemeldete Ort mindestens 2 Felder von dir entfernt ist. Eigene Ortungen des Gegners zählen mehr als Fischermeldungen.</p>
      </Tipp>
    </Kapitel>
  );
}
