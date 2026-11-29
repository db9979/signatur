// Mehrspieler, Teil 2: U-Boot gegen U-Jäger und Gemeinsam gegen die KI (REGELN 22). Zahlen aus PARTIE und RULES.
import { Bild, BildZeile, H2, Merke, Tipp } from "../bausteine.tsx";
import { NACHRICHT_VORLAGEN, PARTIE, R, UJAGD_KATALOG, missionName, mittelText, theaterName } from "../daten.ts";

const P = PARTIE;
const U = P.ujagd;
const G = P.gemeinsam;
const liste = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} und ${xs[xs.length - 1]}` : (xs[0] ?? ""));

/** Aufstellungskatalog mit Punkten, Platz und Wirkung (aus PARTIE und RULES). */
export function Katalog({ eintraege }: { eintraege: readonly { art: Parameters<typeof mittelText>[0]; name: string; punkte: number; platzText: string }[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Mittel</th>
          <th className="z">Punkte</th>
          <th>Platz</th>
          <th>Wirkung</th>
        </tr>
      </thead>
      <tbody>
        {eintraege.map((k) => (
          <tr key={k.art}>
            <td>
              <b>{k.name}</b>
            </td>
            <td className="z">{k.punkte}</td>
            <td>{k.platzText}</td>
            <td>{mittelText(k.art, R)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function UJagd() {
  const kuestenOrte = U.schauplaetze.filter((t) => t !== "offen");
  return (
    <>
      <H2 id="mehrspieler-ujagd">U-Boot gegen U-Jäger</H2>
      <p>
        Der Gejagte fährt <b>nur das U-Boot</b> – mit allen U-Boot-Regeln: Tiefe, Batterie, Schnorcheln, Sprungschicht, Torpedos und (mit Ausrüstung) Minen. In Küstengewässern ({liste(kuestenOrte.map(theaterName))}) heißt der Auftrag „Durchbruch getaucht“ oder „{missionName("lauschposten")}“, auf offener See „{missionName("sperrlinie")}“. Der U-Jäger stellt aus einem eigenen Katalog auf, mit denselben Punkten und Abständen wie der Jäger:
      </p>
      <Katalog eintraege={UJAGD_KATALOG} />
      <Bild name="ujagd-aufstellung-pc" legende={{ katalog: "Katalog des U-Jägers.", punkte: "Aufstellungspunkte.", senden: "Abschicken." }} />
      <p>Zu den Befehlen des Jägers kommen:</p>
      <ul>
        <li>
          <b>Fregatte bewegen</b> ({P.kosten.bewegen} BP): Sie fährt bis {R.units.ujagdfregatte.speed} Hex.
        </li>
        <li>
          <b>Aktives Sonar</b> je Fregatte ({P.kosten.sensor} BP): findet das Boot unabhängig von seiner Akustik, je nach Tiefe unterschiedlich weit (höchstens {R.activeSonar.range} Hex) – verrät aber die Fregatte. Das U-Boot hört den Ping bis {R.activeSonar.heardAt} Hex weit mit Peilung und Entfernung.
        </li>
        <li>
          <b>Tauchpunkt</b> des Hubschraubers ({P.kosten.bewegen} BP, ab Zug {R.units.ujagdheli.fromTurn}): Er springt bis {R.units.ujagdheli.speed} Hex und taucht dort sein Sonar.
        </li>
        <li>
          <b>Bojenfeld</b> ({P.kosten.bojen} BP): Der Seefernaufklärer fliegt zu einem Wasserfeld höchstens {U.bojenWeite} Hex entfernt und wirft Bojen. Sie hören {U.bojenZuege} Züge lang (der Abwurfzug zählt mit) wie eine Horchkette; die Sprungschicht schützt davor nicht. Je Seefernaufklärer gibt es {U.bojenVorrat} Bojenfelder; Bojen oder Kurs, nicht beides im selben Zug.
        </li>
      </ul>
      <BildZeile>
        <Bild name="ujagd-jaeger-pc" legende={{ einheit: "U-Jagd-Fregatte angewählt.", sonar: "Aktives Sonar.", bewegen: "Gewählte Fahrt (aufheben).", bp: "Befehlspunkte." }} />
        <Bild name="ujagd-bojen-pc" legende={{ einheit: "Seefernaufklärer angewählt.", bojen: "Bojenfeld gewählt (aufheben)." }} />
      </BildZeile>
      <BildZeile>
        <Bild name="ujagd-uboot-handy" legende={{ karte: "Die Fahrt des U-Boots: der Ping der Fregatte als Kontakt.", kette: "Was du über die Kette weißt." }} />
        <Bild name="ujagd-nb-handy" legende={{ ergebnis: "Ergebnis.", wertung: "Wertung von U-Boot und U-Jäger." }} />
      </BildZeile>
      <Tipp titel="Als U-Boot">
        <p>Ein Ping verrät dir die Fregatte. Tief unter der Sprungschicht hört dich ihr Passivsonar schlecht – das aktive Sonar und die Bojen aber schon. Wer die Batterie schont, muss seltener schnorcheln; schnorchelnd sieht dich auch das Küstenradar.</p>
      </Tipp>
    </>
  );
}

export function Gemeinsam() {
  return (
    <>
      <H2 id="mehrspieler-gemeinsam">Gemeinsam gegen die KI</H2>
      <p>
        Zwei Kapitäne fahren auf derselben Karte gegen dieselbe Küste; die Küste führt die KI und stellt sich aus dem Startwert auf. Es gibt zwei Missionen:
      </p>
      <ul>
        <li>
          <b>Geleit:</b> Der <b>Geleitschutz</b> ({liste(G.geleitschutz.map((c) => R.classes[c].name))}) bringt den Versorger durch, der ihm automatisch folgt. Der <b>Partner</b> fährt das {liste(G.partnerGeleit.map((c) => R.classes[c].name))} als Vorpostenjäger voraus. Beide müssen ankommen.
        </li>
        <li>
          <b>Durchbruch zu zweit:</b> Der Partner fährt {liste(G.partnerDurchbruch.map((c) => R.classes[c].name))}; auf offener See gilt die Sperrlinie.
        </li>
      </ul>
      <p>Je Zug zieht erst der Partner, dann der Geleitschutz. Die Küste führt je Schiff eine eigene Kette – wer laut ist, bringt vor allem sich selbst in Gefahr. Wer am Ziel ist oder sinkt, wartet; der andere fährt weiter.</p>
      <Bild name="gemeinsam-pc" legende={{ partner: "Das Schiff des Partners auf der Karte.", status: "Partner: Schiff, Rumpf, Tiefe, Datenlink, Fla-Schirm.", datenlink: "Datenlink senden.", schirm: "Fla-Schirm halten.", funk: "Funk mit dem Partner: Vorlagen und Freitext." }} />
      <h3>Datenlink</h3>
      <p>
        Der Datenlink ist ein Befehl je Zug und kostet keine Kommandopunkte, aber Abstrahlung +{G.datenlink}. Senden <b>beide</b>, sieht jeder im nächsten Zug das Lagebild des anderen: Marken, Peilungen und Kontaktmeldungen (als „Datenlink – Partner: …“). Für Waffen zählt nur die eigene Ortung. Das U-Boot sendet nur mit Mast (Sehrohrtiefe oder aufgetaucht). Ohne Datenlink kennt jeder vom anderen nur Ort, Kurs, Rumpf, Tiefe, Fla-FK und die Lage des Versorgers.
      </p>
      <h3>Fla-Schirm</h3>
      <p>
        Liegen beide Schiffe am Ende ihrer Wege höchstens <b>{G.schirm} Hex</b> auseinander, stehen die Fla-FK des Geleitschutzes auch dem Partner bei der Abwehr zur Verfügung – erst seine eigenen, dann die des Geleitschutzes. Der Schirm ist ein Befehl des Geleitschutzes (normal an) und gilt nicht, wenn der Partner im selben Zug selbst Luftabwehr schießt.
      </p>
      <h3>Funk</h3>
      <p>
        Kurze Vorlagen ({liste(Object.values(NACHRICHT_VORLAGEN).map((v) => `„${v.text}${v.peilung ? " 030" : ""}“`))}) oder Freitext bis {G.nachricht} Zeichen. Der Server entfernt Links und Adressen, verdeckt grobe Wörter und zeigt alles nur als Text. Eine Nachricht, die nicht in Ordnung ist, kannst du <b>melden</b>; der Admin entfernt oder behält sie.
      </p>
      <BildZeile>
        <Bild name="gemeinsam-handy" legende={{ partner: "Der Partner auf der Karte.", leiste: "Leiste mit Partner und Funk ausklappen." }} />
        <Bild name="gemeinsam-leiste-handy" legende={{ datenlink: "Datenlink.", liste: "Funk; der Link wurde entfernt.", melden: "Nachricht melden.", text: "Freitext." }} />
      </BildZeile>
      <h3>Wertung</h3>
      <p>
        Gewertet wird gemeinsam: die Summe beider Fahrtwertungen. Kommen beide ans Ziel, ist es ein Sieg mit voller Wertung. Kommt nur einer an, gibt es die halbe Wertung – beim Durchbruch zu zweit trotzdem ein Sieg, beim Geleit nicht. Gibt einer auf, bekommt er 0, der andere die halbe eigene Fahrtwertung.
      </p>
      <Bild name="gemeinsam-nb-pc" legende={{ ergebnis: "Ergebnis.", wertung: "Wertung beider Fahrten.", summe: "Gemeinsame Summe.", zuege: "Züge beider Schiffe." }} />
      <Merke titel="Zusammen bleiben">
        <p>Der Fla-Schirm reicht nur {G.schirm} Hex. Wer zu weit vorausfährt, steht beim ersten Anflug allein. Der Datenlink lohnt, wenn einer etwas sieht, das der andere braucht – nicht dauerhaft.</p>
      </Merke>
    </>
  );
}
