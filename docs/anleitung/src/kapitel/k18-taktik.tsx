import { Beispiel, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { R, sgn } from "../daten.ts";

export function K18Taktik() {
  return (
    <Kapitel id="taktik" titel="Taktik-Tipps" vorspann="Die Zahlen des Spiels wurden mit Tausenden simulierter Fahrten abgestimmt. Drei Spielweisen wurden verglichen: der Rennfahrer (immer schnell, Radar an), der Vorsichtige (Marsch, wenig Abstrahlung) und der Kluge (Haltung nach Lage, Deckung, Haken). Der Kluge kommt auf Normal um ein Vielfaches öfter durch als der Rennfahrer. Hier ist, was er anders macht.">
      <H2 id="taktik-anfaenger">Für Anfänger</H2>
      <ol>
        <li>
          <b>Radar aus.</b> Abstrahlung „Frei“ ({R.emission.frei.abstrahlung}) ist das Lauteste, was du tun kannst. Schalte es nur ein, wenn du wirklich sehen musst – oder kurz vor einem erwarteten Anflug, weit weg vom Schützen.
        </li>
        <li>
          <b>Marsch statt Äußerste.</b> Äußerste Fahrt bringt nur ein Feld mehr, kostet aber Radar {sgn(R.speedMods.aeusserste.radar)} und Akustik {sgn(R.speedMods.aeusserste.akustik)}.
        </li>
        <li>
          <b>Hinter Land fahren.</b> Abschattung ist die billigste Tarnung: Sie kostet nur ein paar Felder Umweg.
        </li>
        <li>
          <b>Bug zum Radar.</b> Marke antippen, Weg so legen, dass die Lage „Bug/Heck“ zeigt ({sgn(R.aspect.bug)} Radar).
        </li>
        <li>
          <b>Haken nach jeder Meldung.</b> Sobald die Kette „Melden“ zeigt: {R.haken.minHex} Felder mit kräftigem Kurswechsel.
        </li>
        <li>
          <b>Nachbesprechung lesen.</b> Nach jeder Fahrt: Welche Signatur hat dich verraten? Genau die senkst du beim nächsten Mal.
        </li>
      </ol>
      <Warnung titel="Der Rennfahrer-Irrtum">
        <p>„Schnell durch, dann sind sie zu spät“ klingt gut, klappt aber selten: Freies Radar und Bugwelle bringen die Kette in einem Zug um zwei Glieder voran, und die Batterie reicht {R.battery.range} Felder weit. In der Simulation scheitert der Rennfahrer auf Normal in vier von fünf Fahrten.</p>
      </Warnung>

      <H2 id="taktik-fortgeschritten">Für Fortgeschrittene</H2>
      <ul>
        <li>
          <b>Kommandopunkte bündeln.</b> IR-Unterdrückung und Entmagnetisierung kosten je {R.irSuppression.kp} KP. Setze sie in dem Zug ein, in dem es darauf ankommt (Minenfeld, drohender Anflug), nicht „sicherheitshalber“ jeden Zug.
        </li>
        <li>
          <b>Warnzeit bewusst wählen.</b> Ist ein Anflug kaum noch zu verhindern, kann „Frei“ in großem Abstand zum Schützen ({R.defense.longMinDist}+ Felder) die Warnzeit lang machen – dann wirken alle drei Abwehrschritte.
        </li>
        <li>
          <b>Den Lagebrief anzweifeln.</b> Auf Normal ist eine Angabe falsch. Wo eine Batterie „fehlen“ könnte, liegt sie oft dort, wo sie das Fahrwasser am besten sieht. Der Bordhubschrauber klärt einmal alles in {R.equipment.heli.range} Feldern auf.
        </li>
        <li>
          <b>Wetter abwarten.</b> Kündigt die Vorhersage Nacht oder Dunst an, lohnt es sich oft, die gefährliche Strecke danach zu legen.
        </li>
        <li>
          <b>Fehlmeldungen nutzen.</b> Hat ein Fischer dich falsch gemeldet, schießt die Küste womöglich auf den falschen Ort. Halte Abstand zu Fischern; ihr Funk ist ihre einzige Waffe.
        </li>
        <li>
          <b>Schießen nur mit Plan.</b> Das Bordgeschütz verrät dich (Sicht {sgn(R.gun.sicht)}). Es lohnt sich gegen ein Schnellboot, das dich ohnehin gleich hat – nicht gegen einen Fischer am Horizont.
        </li>
      </ul>

      <H2 id="taktik-schauplatz">Je Schauplatz</H2>
      <table>
        <thead>
          <tr>
            <th>Schauplatz</th>
            <th>Worauf es ankommt</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>{R.theaters.sund.name}</b>
            </td>
            <td>Zwei Landzungen zwingen dich in einen Zickzack. Nutze sie als Schild gegen die Küstenradare; die Engstellen schnell und still queren.</td>
          </tr>
          <tr>
            <td>
              <b>{R.theaters.fjord.name}</b>
            </td>
            <td>Die Felswände schirmen Radare ab – dafür hört ab Normal eine zweite Peilstation weit über das Wasser. Abstrahlung still ist hier Pflicht. Die schmale Rinne lässt wenig Platz für Haken: früh planen.</td>
          </tr>
          <tr>
            <td>
              <b>{R.theaters.inselkette.name}</b>
            </td>
            <td>Viele Wege durch die Riegel. Wähle den Durchlass, den der Lagebrief am wenigsten bewacht, und halte dich vom Flachwasser um die Inseln fern (Minen, kein Äußerste).</td>
          </tr>
          <tr>
            <td>
              <b>{R.theaters.kueste.name}</b>
            </td>
            <td>Die offene Seite gibt Abstand, die landnahe Seite Deckung. Die enge Hafeneinfahrt im Norden ist der gefährlichste Ort – dort brauchst du Ruhe in der Kette.</td>
          </tr>
          <tr>
            <td>
              <b>{R.theaters.offen.name}</b>
            </td>
            <td>Kein Land, aber viel Deckung: Regenschauer, Handelsschiff-Schatten, schlecht tragende Schallbereiche. Abstrahlung „Begrenzt“ statt „Still“ hält die Warnzeit normal. Satellitenplan im Kopf behalten.</td>
          </tr>
        </tbody>
      </table>

      <H2 id="taktik-mission">Je Mission</H2>
      <ul>
        <li>
          <b>Lauschposten:</b> Das Zielfeld vorher aussuchen, ob es Deckung hat. Die stillen Züge dürfen unterbrochen werden – weicht eine Gefahr, kurz weg und wieder zurück.
        </li>
        <li>
          <b>Geleit:</b> Du bist der Hirte. Langsamer fahren, als du könntest, damit der Versorger dicht bleibt; deine Fla-FK schützen ihn nur in der Nähe.
        </li>
        <li>
          <b>Minenlücke:</b> Halt vor der Durchfahrt. Mit Minenmeidesonar siehst du die Minen nebenan; ohne: schleichend und entmagnetisiert durch die vermutete Lücke.
        </li>
        <li>
          <b>Geleitzug abfangen:</b> Rechtzeitig am Treffpunkt sein, getaucht warten, schießen, sofort {R.haken.minHex}+ Felder absetzen und tief gehen.
        </li>
        <li>
          <b>Sperrlinie:</b> Die Horchkette hört nur Akustik. Durch die Enge in Schleichfahrt – wenn die Zeit es erlaubt.
        </li>
        <li>
          <b>Treffpunkt:</b> Früh in der Nähe sein und in Deckung warten. Ins Zielfeld erst, wenn das Fenster offen ist und kein Kontakt besteht.
        </li>
        <li>
          <b>Abschütteln:</b> Der Fühlungshalter muss nach {R.missions.abschuetteln.shadowTurns} Zügen abdrehen. Bis dahin Abstand gewinnen, dann in Deckung abtauchen, bevor die Ablösung kommt.
        </li>
      </ul>

      <H2 id="taktik-uboot">Mit dem U-Boot</H2>
      <Beispiel titel="Ein guter U-Boot-Zug">
        <p>Tief, Schleichfahrt, unter der Sprungschicht: Akustik {R.sub.depths.tief.akustik} {sgn(R.speedMods.schleich.akustik)}, gegen Schiffssonar noch {sgn(R.sub.layerAkustik)} – kaum zu hören, Batterie {R.sub.drain.schleich} je Zug. Erst wenn die Batterie knapp wird, schnorcheln – dort, wo kein Gegner in der Nähe ist.</p>
      </Beispiel>
      <ul>
        <li>Tiefenwechsel kosten Bewegung: Plane sie dort, wo du ohnehin langsam bist.</li>
        <li>Aufgetaucht bist du für Flugkörper verwundbar – und das freie Radar hört die Funkpeilstelle sehr weit.</li>
        <li>Ein Torpedoschuss verrät deinen Ort sofort. Danach zählt nur noch Abstand.</li>
      </ul>
      <Merke titel="Die drei wichtigsten Sätze">
        <ol>
          <li>Nicht gefunden werden ist billiger als jede Abwehr.</li>
          <li>Jedes Glied der Kette lässt sich brechen – je früher, desto billiger.</li>
          <li>Kleine Signatur hilft doppelt: weniger Kontakte, bessere Täuschung.</li>
        </ol>
      </Merke>
      <Tipp>
        <p>Probiere denselben Startwert zweimal: einmal schnell, einmal klug. Die beiden Nachbesprechungen nebeneinander zeigen besser als jede Anleitung, was eine Haltung bewirkt.</p>
      </Tipp>
    </Kapitel>
  );
}
