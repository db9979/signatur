import { Bild, BildZeile, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";

export function K15Konto() {
  return (
    <Kapitel id="konto" nr={15} titel="Konto, Bestenliste, Freunde, E-Mail" vorspann="Zum Spielen brauchst du kein Konto – Solo läuft ganz ohne Anmeldung und offline. Ein Konto brauchst du nur für die Bestenliste, Freunde und Benachrichtigungen.">
      <H2 id="konto-registrieren">Registrieren</H2>
      <p>
        Ein Konto bekommst du nur mit einem <b>Einladungscode</b> – frag den Betreiber deines Spiels oder einen Mitspieler, der einen hat. Unter <b>Anmelden → Registrieren</b> gibst du deine E-Mail-Anschrift, einen <b>Kapitänsnamen</b> (er erscheint in der Bestenliste und muss eindeutig sein), ein Passwort und den Code ein.
      </p>
      <Bild name="registrieren-handy" legende={{ modus: "Anmelden, Registrieren oder Passwort vergessen.", email: "E-Mail-Anschrift.", name: "Kapitänsname (öffentlich).", passwort: "Passwort – lang ist gut.", code: "Einladungscode.", absenden: "Absenden." }} />
      <ol className="schritte">
        <li>Nach dem Absenden kommt eine <b>Bestätigungsmail</b>. Tippe auf den Link darin.</li>
        <li>Das Spiel öffnet sich und meldet „bestätigt“. Danach meldest du dich mit E-Mail und Passwort an.</li>
        <li>Beim ersten Anmelden kannst du deine bisherigen Solo-Ergebnisse und Auszeichnungen aus diesem Browser ins Konto übernehmen.</li>
      </ol>
      <Tipp titel="Passwort vergessen?">
        <p>Unter „Passwort vergessen“ bekommst du einen Link per Mail, mit dem du ein neues Passwort setzt. Ein geändertes Passwort meldet alle anderen Geräte ab.</p>
      </Tipp>

      <H2 id="konto-seite">Die Kontoseite</H2>
      <Bild name="konto-handy" legende={{ name: "Dein Kapitänsname.", bestenliste: "Zur Bestenliste.", abmelden: "Abmelden (Zugang)." }} />
      <p>Auf der Kontoseite findest du außerdem:</p>
      <ul>
        <li>
          <b>Benachrichtigungen:</b> je Art getrennt für E-Mail und Push (Mitteilung aufs Handy) an- und abschaltbar.
        </li>
        <li>
          <b>Freunde:</b> per Kapitänsname anfragen, Anfragen annehmen, Freunde entfernen.
        </li>
        <li>
          <b>Zugang:</b> abmelden, Passwort ändern, Konto löschen.
        </li>
      </ul>
      <BildZeile>
        <Bild name="konto-benachrichtigungen" unter="Benachrichtigungen: E-Mail und Push je Art." breite={80} />
        <Bild name="konto-freunde" unter="Freunde per Kapitänsname anfragen." breite={80} />
      </BildZeile>
      <Merke titel="Mails im Stil des Spiels">
        <p>Mails sehen aus wie ein Funkspruch – Papier, Marinetinte, Siegelrot – und verraten nie etwas, das du im Spiel nicht wissen dürftest. Jede Mail hat einen Abmelde-Link, der ohne Anmeldung funktioniert. Es gibt keine Tracker und keine nachgeladenen Bilder.</p>
      </Merke>
      <Tipp titel="Push aufs Handy">
        <p>Push-Mitteilungen kommen auch bei geschlossenem Spiel an, wenn du es zum Home-Bildschirm hinzugefügt und Mitteilungen erlaubt hast. Mit „Test“ prüfst du, ob es klappt. Benachrichtigungen wie „Du bist dran“ kommen mit den Briefwechsel-Partien einer späteren Version.</p>
      </Tipp>

      <H2 id="konto-einreichen">Fahrten einreichen</H2>
      <p>
        Nach einer <b>Tagesfahrt</b> oder einer Fahrt mit festem Startwert bietet die Nachbesprechung „Einreichen“ an. Eingereicht wird nicht deine Punktzahl, sondern der Startwert mit allen Befehlen: Der Server spielt die Fahrt selbst nach und wertet sie. Schummeln ist so nicht möglich.
      </p>
      <BildZeile>
        <Bild name="einreichen-handy" legende={{ einreichen: "Fahrt einreichen (mit Konto)." }} />
        <Bild name="eingereicht" unter="Bestätigung mit den vom Server gerechneten Punkten." breite={80} />
      </BildZeile>

      <H2 id="konto-bestenliste">Bestenliste</H2>
      <ul>
        <li>
          <b>Heute:</b> die heutige Tagesfahrt. Es zählt der <b>erste</b> Versuch jedes Spielers.
        </li>
        <li>
          <b>Woche:</b> die Tagesfahrten der Woche zusammen.
        </li>
        <li>
          <b>Ewig:</b> Bestwerte je Mission, Schiff und Schwierigkeit (filterbar).
        </li>
        <li>
          <b>Kreis:</b> alle Spieler oder nur deine Freunde.
        </li>
      </ul>
      <Bild name="bestenliste-pc" legende={{ liste: "Liste wählen: Heute, Woche, Ewig.", eintrag: "Ein Eintrag: Platz, Kapitän, Punkte, Rang." }} />
      <H2 id="konto-ansehen">Fahrt ansehen</H2>
      <p>Jede eingereichte Fahrt lässt sich als Wiederholung ansehen – aus eigener Sicht (was der Kapitän wusste und befahl) und aus Gegnersicht (wie in der Nachbesprechung). So lernst du von den Besten.</p>
      <Bild name="fahrt-ansicht-pc" legende={{ sicht: "Eigene Sicht oder Gegnersicht.", vor: "Zug vor und zurück.", befehl: "Befehl des Kapitäns in diesem Zug.", punkte: "Wertung." }} />
      <Warnung titel="Was andere sehen">
        <p>Andere Spieler sehen deinen Kapitänsnamen, deine eingereichten Fahrten und Punkte – nie deine E-Mail-Anschrift. Löschst du dein Konto, verschwinden auch deine Einträge in der Bestenliste.</p>
      </Warnung>
    </Kapitel>
  );
}
