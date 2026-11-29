import { Bild, BildZeile, H2, Kapitel, KapVerweis, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { R, pct, unitName, type SigKey, type UnitKey } from "../daten.ts";

const W = R.waffen;
const I = R.equipment.items;
const KURZ: Record<SigKey, string> = { radar: "Radar", ir: "IR", akustik: "Akustik", magnetik: "Magnetik", sicht: "Sicht", abstrahlung: "Abstrahlung" };

/** „IR +1, Sicht +1“ aus dem Signaturaufschlag einer Waffe. */
const auf = (sig: Partial<Record<SigKey, number>>) =>
  (Object.entries(sig) as [SigKey, number][]).map(([k, v]) => `${KURZ[k]} +${v}`).join(", ");
/** Chance, dass mindestens einer von n Schüssen trifft. */
const mindestens = (p: number, n: number) => 1 - (1 - p) ** n;
const RL = R.campaign.reload;
const preis = (art: keyof typeof RL) => (RL[art].stueck === 1 ? `${RL[art].punkte} Werftpunkt je Stück` : `${RL[art].punkte} Werftpunkt je ${RL[art].stueck} Stück`);

export function K10Waffen() {
  const abwehr = Object.entries(W.seeziel.abwehr) as [UnitKey, number][];
  return (
    <Kapitel id="waffen" titel="Eigene Waffen" vorspann="Jede eigene Waffe kann ein Glied der gegnerischen Kette brechen – aber Feuern ist laut. Jeder Schuss kostet Kommandopunkte und Vorrat, hebt im selben Zug deine Signatur und verrät der Küste, wo du bist.">
      <H2 id="waffen-grundsatz">Grundsätze</H2>
      <ul>
        <li>
          <b>Höchstens eine Waffe je Zug.</b> Das Bordgeschütz und der Torpedo des U-Boots zählen mit.
        </li>
        <li>
          <b>Ziel nur aus eigener Ortung:</b> Du brauchst eine eigene Ortung des Ziels, höchstens einen Zug alt – durch Radar, Ausguck, Sonar oder den Bordhubschrauber. Ohne Ziel bleibt die Waffe grau und sagt, was fehlt.
        </li>
        <li>
          <b>Der Schuss verrät dich:</b> Die Küste erhält eine Ortung an deinem Feld, ihre Kette steigt um den Wert der Waffe – höchstens bis <b>Melden</b>, wenn ein Schütze bereit ist (dann mit Meldung an deinem Ort), sonst bis <b>Verfolgen</b>. Danach läuft der Zug normal weiter: Entdeckungswürfe können die Kette im selben Zug noch auf Zuweisen treiben.
        </li>
        <li>
          <b>Vor dem Zug steht der Preis dabei:</b> was der Schuss verrät („verrät dich: IR +2, Sicht +2 · Kette Küste +2“) und wie gut er trifft. Nach dem Zug meldet die Rückmeldung Treffer und Verrat, die Nachbesprechung zeigt jeden Einsatz mit seinen Folgen.
        </li>
      </ul>
      <Bild
        name="waffe-fla-handy"
        legende={{
          fla: "Die Waffe mit Vorrat, Kosten und Wirkung; darunter das Ziel mit Peilung, Entfernung und Trefferchance.",
          folgen: "Was der Schuss verrät – in Rot. Gewählt springt die Abstrahlung unten auf Frei.",
        }}
      />
      <p>Am Handy stehen die Waffen im Blatt „Maßnahmen“ unter dem Bordgeschütz, am PC in der Befehlsspalte. Ein Ziel wählst du über den Zielknopf oder mit „Auf der Karte wählen“ direkt auf der Karte. Ist ein Ziel gewählt, nennt eine Warnung darunter den ganzen Preis (Bild unten am PC).</p>

      <H2 id="waffen-uebersicht">Die vier Waffen</H2>
      <table>
        <thead>
          <tr>
            <th>Waffe</th>
            <th>Wer</th>
            <th>Ziel</th>
            <th>Kosten</th>
            <th>Verrät dich</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>{W.fla.name}</b>
            </td>
            <td>{R.classes.korvette.name}, {R.classes.fregatte.name}</td>
            <td>
              {W.fla.ziele.map(unitName).join(" oder ")}, höchstens {W.fla.range} Hex; Abstrahlung Frei
            </td>
            <td>
              {W.fla.kp} KP, {W.fla.missiles} Fla-FK
            </td>
            <td>
              {auf(W.fla.sig)}; Kette +{W.fla.kette} (nach Treffer +{W.fla.ketteTreffer})
            </td>
          </tr>
          <tr>
            <td>
              <b>{W.seeziel.name}</b>
            </td>
            <td>Korvette, Fregatte mit Ausrüstung</td>
            <td>
              {abwehr.map(([k]) => unitName(k)).join(", ")}, höchstens {W.seeziel.range} Hex
            </td>
            <td>
              {W.seeziel.kp} KP, 1 Flugkörper
            </td>
            <td>
              {auf(W.seeziel.sig)}; Kette +{W.seeziel.kette}
            </td>
          </tr>
          <tr>
            <td>
              <b>U-Jagd</b> ({W.ujagd.name})
            </td>
            <td>Fregatte; Korvette nur mit Ausrüstung</td>
            <td>geortetes U-Boot, höchstens {W.ujagd.range} Hex</td>
            <td>
              {W.ujagd.kp} KP, 1 {W.ujagd.name}
            </td>
            <td>
              {auf(W.ujagd.sig)}; Kette +{W.ujagd.kette} (bis Verfolgen)
            </td>
          </tr>
          <tr>
            <td>
              <b>Minen legen</b>
            </td>
            <td>U-Boot mit Ausrüstung</td>
            <td>eigenes Feld, nur Flachwasser oder Engstelle</td>
            <td>
              {W.minen.kp} KP, 1 {W.minen.name}
            </td>
            <td>
              {auf(W.minen.sig)} beim Legen; je Detonation Kette +{W.minen.kette}
            </td>
          </tr>
        </tbody>
      </table>

      <H2 id="waffen-luftabwehr">Luftabwehr</H2>
      <p>
        Die Luftabwehr holt einen Aufklärer herunter, der dich sucht. Jeder Schuss verbraucht {W.fla.missiles} Fla-FK, die dir danach bei der Abwehr gegen anfliegende Flugkörper fehlen (<KapVerweis id="abwehr" />). Jeder Fla-FK trifft mit {pct(W.fla.hit)}, zusammen also mit etwa {pct(mindestens(W.fla.hit, W.fla.missiles))}. Weil das Feuerleitradar senden muss, springt die Abstrahlung in diesem Zug auf <b>Frei</b>.
      </p>
      <ul>
        <li>
          <b>Treffer:</b> Der Aufklärer ist aus dem Spiel. Hatte er dich im letzten Zug, ist die <b>Meldung gebrochen</b>: Die Kette steigt dann nur um {W.fla.ketteTreffer} und höchstens bis Verfolgen.
        </li>
        <li>
          <b>Ersatz:</b> Die Küste schickt nach {W.fla.ersatz} Zügen einen neuen Aufklärer vom Kartenrand, der zu deiner letzten Ortung fliegt (ein Hubschrauber nur, solange sein Schiff schwimmt).
        </li>
        <li>
          <b>Funkpeilstelle in Reichweite</b> (auf offener See immer): Sie hört das Feuerleitradar. Dann bricht auch ein Treffer die Meldung nicht, die Kette steigt wie beim Fehlschuss um {W.fla.funk.kette}, und der Ersatz kommt schon nach {W.fla.funk.ersatz} Zügen. Die Vorschau sagt es vorher an.
        </li>
      </ul>
      <BildZeile>
        <Bild name="kurz-waffen-handy" legende={{ einfuehrung: "Kurze Einführung beim ersten Ziel in Reichweite.", schritt: "Schritt von …", weiter: "Weiter.", ende: "Überspringen." }} />
        <Bild name="waffe-fla-rueckmeldung" unter="Rückmeldung nach dem Schuss." breite={70} />
      </BildZeile>

      <H2 id="waffen-seeziel">Seezielflugkörper</H2>
      <p>
        Mit der Ausrüstung „{I.seeziel.name}“ ({I.seeziel.cost} Punkte) hast du {W.seeziel.vorrat} Seezielflugkörper an Bord. Ein Treffer schaltet das Ziel aus. War es der <b>zugewiesene Schütze</b> mit Feuerlösung, fällt die Kette auf Melden zurück – Zuweisen ist gebrochen. Der Gegner wehrt sich: {abwehr.map(([k, p]) => `${unitName(k)} ${pct(p)}`).join(", ")} der Flugkörper fängt er ab. Kein Schuss ist lauter: {auf(W.seeziel.sig)}.
      </p>
      <Bild name="waffe-seeziel-pc" legende={{ seeziel: "Seezielflugkörper mit Ziel und Trefferchance.", warnung: "Der Preis des Schusses.", vorrat: "Vorrat in der Kopfzeile (SZFK, LT)." }} />

      <H2 id="waffen-ujagd">U-Jagd</H2>
      <p>
        Die Fregatte trägt {W.ujagd.fregatte} Leichttorpedos (Bordhubschrauber oder Werfer); die Ausrüstung „{I.ujagd.name}“ ({I.ujagd.cost} Punkte) bringt +{W.ujagd.plus} – die Korvette kann erst damit U-Boote angreifen. Ziel ist ein U-Boot, das du selbst geortet hast (Schleppsonar oder Bordhubschrauber). Treffer mit {pct(W.ujagd.hit)}, mit Ortung durch den Bordhubschrauber {pct(W.ujagd.hit + W.ujagd.heliBonus)}: Das U-Boot sinkt, seine Kette erlischt.
      </p>

      <H2 id="waffen-minen">Minen legen (U-Boot)</H2>
      <p>
        Mit der Ausrüstung „{I.ubMinen.name}“ ({I.ubMinen.cost} Punkte) trägt das U-Boot {W.minen.vorrat} Minen. Du legst sie auf deinem eigenen Feld, nur in Flachwasser oder einer Engstelle. Befährt eine gegnerische Einheit das Feld, trifft die Mine mit {pct(W.minen.hit)} (je Einheit und Zug ein Wurf); gezündet ist sie verbraucht. Jede Detonation hebt die Kette der Küste um {W.minen.kette} – mit einem Verdacht am Minenfeld, nicht an deinem jetzigen Ort.
      </p>
      <BildZeile>
        <Bild name="waffe-ujagd-handy" legende={{ ujagd: "Leichttorpedo auf ein geortetes U-Boot.", warnung: "Preis und Trefferchance." }} />
        <Bild name="mine-gelegt-handy" legende={{ mine: "Eigene Mine auf der Karte.", rueckmeldung: "„Mine gelegt“ in der Rückmeldung." }} />
      </BildZeile>
      <Tipp titel="Engpass sperren">
        <p>Wer mit Ereignissen fährt, Minen an Bord hat und noch kein Nebenziel hat, bekommt eines dazu: eine markierte Engstelle oder ein flaches Feld nahe dem erwarteten Weg. Liegt dort (höchstens 1 Hex daneben) eine Mine, gibt es +{W.minen.nebenzielBonus} Punkte.</p>
      </Tipp>

      <H2 id="waffen-folgen">Folgen in der Nachbesprechung</H2>
      <p>Die Nachbesprechung führt jeden Einsatz unter „Eigene Waffen und ihre Folgen“ auf: Zug, Waffe, Ziel, Ergebnis und was die Küste dadurch gewann. Die Lehren nennen teure Schüsse („Dein Seezielflugkörper in Zug 6 brachte die Küste auf Zuweisen“) und loben gebrochene Glieder.</p>
      <Bild name="nb-waffen-folgen" unter="Eigene Waffen und ihre Folgen." breite={110} />

      <H2 id="waffen-werft">Nachladen in der Werft</H2>
      <p>
        Im Feldzug bleibt der Waffenvorrat von Fahrt zu Fahrt. Die Werft lädt nach, höchstens bis zum vollen Vorrat aus Schiff und Ausrüstung: Seezielflugkörper {preis("seeziel")}, Leichttorpedos {preis("ujagd")}, Minen {preis("minen")}.
      </p>
      <Bild name="werft-waffen-pc" legende={{ vorrat: "Waffenvorrat jetzt / voll.", punkte: "Werftpunkte und Kosten des Auftrags.", ujagd: "Leichttorpedos nachladen." }} />
      <Merke titel="Wann lohnt ein Schuss?">
        <p>Wenn er genau das Glied bricht, das dich gleich trifft: den Aufklärer, der dich gerade meldet, oder den Schützen mit Feuerlösung. Ein Schuss „auf Vorrat“ bringt die Küste nur näher an dich heran. Danach gilt: Haken schlagen und still werden.</p>
      </Merke>
      <Warnung titel="Fla-FK sind doppelt verplant">
        <p>Jeder Schuss der Luftabwehr nimmt dir {W.fla.missiles} Fla-FK für die Abwehr. Wer früh viel schießt, steht beim ersten Anflug mit leerem Magazin da.</p>
      </Warnung>
    </Kapitel>
  );
}
