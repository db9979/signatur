import { Begriff, Beispiel, H2, KapVerweis, Kapitel, Merke, Tipp } from "../bausteine.tsx";
import { KettenGrafik } from "../grafiken.tsx";
import { R, SIG_KEYS, SIG_NAMES, missionName } from "../daten.ts";

export function K01Worum() {
  return (
    <Kapitel
      id="worum"
     
      titel="Worum geht es?"
      vorspann="In Signatur führst du ein Kriegsschiff oder ein U-Boot durch Wasser, das der Gegner (die Küste) überwacht. Du gewinnst nicht durch Feuerkraft, sondern indem du nicht gefunden wirst – und wenn doch, indem du die Kette vom Entdecken bis zum Treffer zerreißt."
    >
      <H2 id="worum-signatur">Was ist eine Signatur?</H2>
      <p>
        Jedes Schiff hinterlässt Spuren: Es wirft Radarwellen zurück, ist warm, macht Lärm, stört das Magnetfeld der Erde, ist zu sehen und sendet mit seinem eigenen Radar und Funk. Jede dieser Spuren heißt <Begriff>Signatur</Begriff>. Im Spiel gibt es {SIG_KEYS.length} davon: {SIG_KEYS.map((k) => SIG_NAMES[k]).join(", ")}.
      </p>
      <p>
        Jede Signatur hat einen Wert von <b>{R.sig.min}</b> (kaum zu finden) bis <b>{R.sig.max}</b> (leuchtet). Wie hoch er ist, hängt von deinem Schiff ab – und vor allem davon, wie du fährst: Schnelle Fahrt ist laut, eingeschaltetes Radar ist weithin zu hören, und wer quer zum gegnerischen Radar fährt, zeigt ihm eine große Fläche.
      </p>
      <Merke>
        <p>Schnell ist laut. Radar an ist sichtbar. Radar aus ist blind. Fast jede Entscheidung im Spiel ist eine Abwägung zwischen diesen drei Sätzen.</p>
      </Merke>

      <H2 id="worum-gegner">Der Gegner würfelt – jeden Zug</H2>
      <p>
        Die Gegenseite besteht aus <Begriff>Sensoren</Begriff> (Geräte und Beobachter, die nach dir suchen: Küstenradar, Peilstationen, Seefernaufklärer, U-Boote, Fischer …) und <Begriff>Schützen</Begriff> (Flugkörperbatterien, Schnellboote, Zerstörer, U-Boote). In jedem <Begriff>Zug</Begriff> – einer Spielrunde, in der du einen Befehl gibst und die Gegenseite reagiert – würfelt jeder Sensor, der dich erreichen kann, ob er dich bemerkt. Je größer deine passende Signatur und je näher du bist, desto eher gelingt das. Wie genau, steht in <KapVerweis id="signaturen" ziel="sig-wurf" />.
      </p>

      <H2 id="worum-kette">Die Kette: vom Entdecken bis zum Treffer</H2>
      <p>
        Ein einzelner Kontakt ist noch keine Gefahr. Damit dich eine Waffe trifft, muss die Gegenseite fünf Schritte nacheinander schaffen. Diese Schritte heißen die <Begriff>Kette</Begriff> (in der Fachsprache „Kill Chain“). Jede gegnerische Seite – zum Beispiel „die Küste“ oder „das U-Boot“ – führt ihre eigene Kette gegen dich.
      </p>
      <KettenGrafik />
      <p>
        Das Wichtigste daran: <b>Jedes Glied lässt sich brechen.</b> Wer nicht erfasst wird, wird nicht verfolgt. Wer nach einer Meldung einen Haken schlägt, macht die Meldung wertlos. Wer die Feuerlösung stört, wird nicht beschossen. Und selbst ein Anflug lässt sich noch abwehren. Wie das geht, erklärt <KapVerweis id="kette" />.
      </p>

      <H2 id="worum-ablauf">So läuft eine Fahrt ab</H2>
      <ol className="schritte">
        <li>
          <b>Start:</b> Du nimmst die nächste Fahrt, die dir deine Laufbahn vorschlägt, wählst Schiff, Schauplatz, Mission und Schwierigkeit selbst – oder die Tagesfahrt, die für alle gleich ist.
        </li>
        <li>
          <b>Lagebrief:</b> Eine Karte mit den vermuteten Gegnern und eine Wettervorhersage. Vorsicht: Auf „Normal“ und „Schwer“ stimmt nicht jede Angabe.
        </li>
        <li>
          <b>Ausrüstung:</b> Du verteilst {R.equipment.points} Punkte auf Ausrüstung – leisere Maschinen, Täuschkörper, ein Bordhubschrauber und mehr.
        </li>
        <li>
          <b>Fahrt:</b> Zug um Zug wählst du Fahrt, Abstrahlung und Maßnahmen und tippst das Zielfeld an. Dann rechnet das Spiel den Zug aus.
        </li>
        <li>
          <b>Nachbesprechung:</b> Nach der Fahrt siehst du, was der Gegner wirklich wusste – Zug für Zug, mit jedem Würfelwurf – und die drei wichtigsten Lehren. Die Fahrt bringt Erfahrung für deine Laufbahn.
        </li>
      </ol>
      <Beispiel titel="Eine typische Mission">
        <p>
          „{missionName("durchbruch")}“: Fahre vom Südrand der Karte bis zum Nordrand, im Sund in höchstens {R.missions.durchbruch.turns} Zügen. Unterwegs liegen Küstenradare, eine Peilstation, ein Schnellboot und vielleicht eine Flugkörperbatterie. Du siehst sie anfangs nur als vermutete Marken auf der Karte.
        </p>
      </Beispiel>

      <H2 id="worum-begriffe">Ein paar Grundbegriffe</H2>
      <ul>
        <li>
          <Begriff>Feld</Begriff> oder <Begriff>Hex</Begriff>: Die Karte besteht aus Sechsecken. Entfernungen und Reichweiten zählen in Feldern.
        </li>
        <li>
          <Begriff>Kommandopunkte (KP)</Begriff>: Jedes Schiff hat {R.classes.korvette.kp} KP je Zug. Manche Maßnahmen kosten KP (zum Beispiel IR-Unterdrückung {R.irSuppression.kp} KP, Bordgeschütz {R.gun.kp} KP). Fahren, Abstrahlung und Lage kosten nichts.
        </li>
        <li>
          <Begriff>Marke</Begriff>: Ein Zeichen auf der Karte für einen Gegner. Vermutete Marken sind gestrichelt und tragen ein „?“, sichere sind klar gezeichnet.
        </li>
        <li>
          <Begriff>Peilung</Begriff>: Eine Richtung in Grad (000 = Norden, 090 = Osten). Ein Peilsensor weiß oft nur die Richtung, nicht die Entfernung.
        </li>
        <li>
          <Begriff>Startwert (Seed)</Begriff>: Aus ihm entstehen Karte, Gegner und Wetter. Gleicher Startwert, gleiche Fahrt – praktisch zum Vergleichen mit Freunden.
        </li>
      </ul>
      <H2 id="worum-arten">Allein oder zu zweit</H2>
      <p>
        Allein fährst du gegen die Küste, die der Computer führt: freie Fahrt, Schnellfahrt, Tagesfahrt und Feldzug (<KapVerweis id="modi" />). Mit Konto spielst du auch <b>Partien</b> gegen oder mit anderen Kapitänen – als Briefwechsel, jeder zieht, wann er Zeit hat: Jäger gegen Gejagten, U-Boot gegen U-Jäger oder gemeinsam gegen die KI (<KapVerweis id="mehrspieler" />). Eigene Waffen gibt es auch, aber jeder Schuss verrät dich (<KapVerweis id="waffen" />).
      </p>
      <Tipp>
        <p>Neu an Bord? Die geführte Einführung im Spiel zeigt die wichtigsten Knöpfe in wenigen Schritten. Danach hilft dir das nächste Kapitel durch deine erste eigene Fahrt.</p>
      </Tipp>
    </Kapitel>
  );
}
