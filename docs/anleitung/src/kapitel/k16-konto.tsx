import { Bild, BildZeile, H2, KapVerweis, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";

export function K16Konto() {
  return (
    <Kapitel id="konto" titel="Konto, Bestenliste, Freunde, E-Mail" vorspann="Zum Spielen brauchst du kein Konto – Solo läuft ganz ohne Anmeldung und offline. Ein Konto brauchst du für die Bestenliste, Partien, Freunde und Benachrichtigungen – und damit dein Spielstand auf allen deinen Geräten weitergeht.">
      <H2 id="konto-registrieren">Registrieren</H2>
      <p>
        Ein Konto bekommst du nur mit einem <b>Einladungscode</b> – frag den Betreiber deines Spiels oder einen Mitspieler, der einen hat. Unter <b>Anmelden → Registrieren</b> gibst du deine E-Mail-Anschrift, einen <b>Kapitänsnamen</b> (er erscheint in der Bestenliste und muss eindeutig sein), ein Passwort und den Code ein.
      </p>
      <Bild name="registrieren-handy" legende={{ modus: "Anmelden, Registrieren oder Passwort vergessen.", email: "E-Mail-Anschrift.", name: "Kapitänsname (öffentlich).", passwort: "Passwort – lang ist gut.", code: "Einladungscode.", absenden: "Absenden." }} />
      <ol className="schritte">
        <li>Nach dem Absenden kommt eine <b>Bestätigungsmail</b>. Tippe auf den Link darin.</li>
        <li>Das Spiel öffnet sich und meldet „bestätigt“. Danach meldest du dich mit E-Mail und Passwort an.</li>
        <li>Beim ersten Anmelden wird dein Spielstand aus diesem Browser mit dem Konto abgeglichen (siehe unten).</li>
      </ol>
      <Tipp titel="Passwort vergessen?">
        <p>Unter „Passwort vergessen“ bekommst du einen Link per Mail, mit dem du ein neues Passwort setzt. Ein geändertes Passwort meldet alle anderen Geräte ab.</p>
      </Tipp>

      <H2 id="konto-seite">Die Kontoseite</H2>
      <Bild name="konto-handy" legende={{ name: "Dein Kapitänsname.", bestenliste: "Zur Bestenliste.", abgleich: "Spielstand: dieses Gerät, letzter Abgleich, „Jetzt abgleichen“.", abmelden: "Abmelden (Zugang)." }} />
      <p>Auf der Kontoseite findest du außerdem:</p>
      <ul>
        <li>
          <b>Spielstand:</b> Abgleich mit dem Konto und der Datenschutzhinweis (siehe unten).
        </li>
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
        <p>Push-Mitteilungen kommen auch bei geschlossenem Spiel an, wenn du es zum Home-Bildschirm hinzugefügt und Mitteilungen erlaubt hast. Mit „Test“ prüfst du, ob es klappt. „Du bist dran“, Erinnerungen vor Fristende, Einladungen und Ergebnisse deiner Partien kommen auf diesem Weg (<KapVerweis id="mehrspieler" ziel="mehrspieler-fristen" />).</p>
      </Tipp>

      <H2 id="konto-abgleich">Spielstand auf allen Geräten</H2>
      <p>
        Bist du angemeldet, gleicht das Spiel deinen Spielstand mit dem Konto ab: laufende Fahrt, Feldzug, Ergebnisse, Auszeichnungen, Laufbahn und Einstellungen. So fährst du am Handy los und am PC weiter. Abgeglichen wird beim Öffnen, regelmäßig im Hintergrund, sobald nach einer Funkstille wieder Netz da ist, und mit <b>Jetzt abgleichen</b>. Ohne Netz spielst du einfach weiter; alles wird lokal gespeichert und später abgeglichen.
      </p>
      <Bild name="konto-abgleich" legende={{ jetzt: "Sofort abgleichen. Darüber: dieses Gerät und der letzte Abgleich." }} breite={70} />
      <ul>
        <li>Ergebnisse und Auszeichnungen werden zusammengeführt – es geht nichts verloren.</li>
        <li>Bei Laufbahn und Einstellungen gewinnt der neuere Stand.</li>
        <li>
          Ging dieselbe laufende Fahrt (oder derselbe Feldzug) auf zwei Geräten verschieden weiter, fragt das Spiel <b>„Stand von … übernehmen?“</b> und nennt das andere Gerät und die Zeiten. Du wählst „Übernehmen“ oder „Diesen Stand behalten“; der nicht gewählte Stand wird auf allen Geräten ersetzt.
        </li>
        <li>Abmelden lässt alles auf diesem Gerät, wie es ist – nur der Abgleich hört auf.</li>
      </ul>

      <H2 id="konto-spieldaten">Spieldaten und Datenschutz</H2>
      <p>
        Unabhängig vom Konto schickt Signatur nach jeder Fahrt ein paar <b>anonyme Spieldaten</b>: Version und Regelversion, Art der Fahrt, Schiff, Stufe, Mission, Schauplatz, Ergebnis, Züge, ob abgebrochen, höchste Kette, Punkte und den Tag. Nicht dabei sind Konto, IP-Adresse, Befehle und Startwert – niemand kann eine Fahrt einer Person zuordnen. Die Daten helfen, Missionen fair einzustellen: Der Betreiber vergleicht sie mit der Simulation (Anhang A). Ohne Netz werden sie gesammelt und später geschickt.
      </p>
      <p>
        Beim ersten Start erklärt ein Hinweis das Ganze („Einverstanden“, „Mehr erfahren“, „Abschalten“). Abschalten kannst du jederzeit in den Einstellungen unter <b>Daten</b>; gesammelte, noch nicht gesendete Daten werden dann verworfen.
      </p>
      <BildZeile>
        <Bild name="spieldaten-hinweis-handy" legende={{ hinweis: "Hinweis beim ersten Start.", ok: "Einverstanden.", mehr: "Mehr erfahren: was genau gesammelt wird.", aus: "Abschalten." }} />
        <Bild name="einstellungen-daten-handy" legende={{ spieldaten: "Spieldaten teilen an oder aus; darunter „Datenschutz – mehr erfahren“." }} />
      </BildZeile>
      <Bild name="datenschutz-handy" unter="Datenschutz: was Spieldaten und Konto speichern." breite={90} />

      <H2 id="konto-einreichen">Fahrten einreichen</H2>
      <p>
        Nach einer <b>Tagesfahrt</b> oder einer Fahrt mit festem Startwert bietet die Nachbesprechung „Einreichen“ an. Eingereicht wird nicht deine Punktzahl, sondern der Startwert mit allen Befehlen: Der Server spielt die Fahrt selbst nach und wertet sie. Schummeln ist so nicht möglich. Ergebnisse deiner Partien kommen ohne Einreichen in die Bestenlisten der Partien (<KapVerweis id="mehrspieler" ziel="mehrspieler-bestenliste" />).
      </p>
      <BildZeile>
        <Bild name="einreichen-handy" legende={{ einreichen: "Fahrt einreichen (mit Konto)." }} />
        <Bild name="eingereicht" unter="Bestätigung mit den vom Server gerechneten Punkten." breite={80} />
      </BildZeile>

      <H2 id="konto-bestenliste">Bestenliste</H2>
      <ul>
        <li>
          <b>Heute:</b> die heutige Tagesfahrt. Es zählt der <b>erste</b> angemeldet begonnene Versuch jedes Spielers (Start-Token, <KapVerweis id="modi" ziel="modi-tag" />).
        </li>
        <li>
          <b>Woche:</b> die Tagesfahrten der Woche zusammen.
        </li>
        <li>
          <b>Ewig:</b> Bestwerte je Mission, Schiff und Schwierigkeit (filterbar). Hier stehen auch freie Fahrten mit selbst gewähltem Startwert – gekennzeichnet mit „Startwert frei gewählt“, denn anders als bei der Tagesfahrt hat sie nicht jeder unter gleichen Bedingungen gefahren.
        </li>
        <li>
          <b>Spielart</b> (Filter): alle, nur normale Fahrten oder nur „Schnell“ für die Schnellfahrt.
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
