import { Bild, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { kap } from "../ordnung.ts";
import { SERVER } from "../daten.ts";

export function AnhangAdmin() {
  return (
    <Kapitel id="admin" nr="A" titel="Betrieb für Admins" vorspann="Der Server liefert das Spiel aus und verwaltet Konten, Bestenliste, Partien und Mails. Alles läuft in einem einzigen Container; die Daten liegen in einem Ordner neben dem Container. Dieser Anhang beschreibt Einrichtung und Verwaltung.">
      <H2 id="admin-start">Einrichten</H2>
      <ol className="schritte">
        <li>
          Im Ordner des Spiels die Vorlage kopieren: <code>cp .env.example .env</code>, dann darin eintragen:
          <ul>
            <li>
              <code>APP_SECRET</code> – ein langer Zufallswert (z. B. <code>openssl rand -base64 32</code>). Ohne ihn verschickt der Server keine Mails; er verschlüsselt das SMTP-Passwort und signiert Abmelde-Links.
            </li>
            <li>
              <code>ADMIN_EMAIL</code> – wer sich zuerst mit dieser Anschrift registriert, wird Admin und braucht keinen Einladungscode.
            </li>
            <li>
              <code>PUBLIC_URL</code> – die öffentliche Adresse (für Links in Mails).
            </li>
          </ul>
        </li>
        <li>
          Starten: <code>docker compose up -d --build</code>. Der Container lauscht auf Port 8081; Daten (Datenbank, Sicherungen, Schlüssel für Push) liegen im Ordner <code>./data</code>.
        </li>
        <li>Im Spiel mit der Admin-Anschrift registrieren, Mail bestätigen, anmelden. Auf der Kontoseite erscheint der Knopf „Admin“.</li>
      </ol>
      <Warnung titel="APP_SECRET nicht verlieren">
        <p>Wird APP_SECRET geändert, kann der Server das gespeicherte SMTP-Passwort nicht mehr lesen: Es muss im Admin-Bereich neu eingegeben werden. Die .env gehört nie ins Repository.</p>
      </Warnung>
      <Tipp titel="Optionale Einstellungen">
        <p>
          <code>MAIL_MODE</code>: <code>smtp</code> (Standard), <code>datei</code> (Testbetrieb: Mails landen als Datei in <code>data/mails</code>) oder <code>aus</code>. <code>TRUST_PROXY</code> für den Betrieb hinter einem Reverse-Proxy (siehe unten). <code>COOKIE_SECURE</code> ist bei https automatisch an. <code>DB_WARN_MB</code>: ab dieser Größe der Datenbank warnt die Überwachung (Standard 500).
        </p>
      </Tipp>

      <H2 id="admin-codes">Einladungscodes</H2>
      <p>Neue Spieler brauchen einen Code. Unter „Codes“ legst du einen an – mit der Zahl der Nutzungen und einem Ablaufdatum. Die Liste zeigt, wie oft jeder Code genutzt wurde und von wem; ein Code lässt sich jederzeit sperren.</p>
      <Bild name="admin-codes-pc" legende={{ tabs: "Bereiche des Admin-Bereichs.", anzahl: "Wie oft der Code genutzt werden darf.", anlegen: "Code anlegen.", neu: "Der neue Code zum Weitergeben.", liste: "Alle Codes mit Nutzung, Ablauf, Sperren." }} />

      <H2 id="admin-mail">Mailserver</H2>
      <p>Unter „E-Mail“ trägst du den SMTP-Server ein: Adresse, Port, Verschlüsselung, Benutzer, Passwort und Absender. Das Passwort wird verschlüsselt gespeichert. „Testmail“ schickt dir eine Probe; das Versandprotokoll zeigt die letzten Mails mit Fehlern.</p>
      <Bild name="admin-mail-pc" legende={{ host: "SMTP-Server.", absender: "Absender der Mails.", speichern: "Speichern.", test: "Testmail an dich.", protokoll: "Versandprotokoll." }} />

      <H2 id="admin-proxy">Hinter einem Reverse-Proxy</H2>
      <p>
        Läuft der Container hinter einem Reverse-Proxy (etwa für https), trägt <code>TRUST_PROXY</code> die Adresse des Proxys ein, z. B. <code>TRUST_PROXY=192.168.178.218</code>; mehrere Adressen oder Netze durch Komma getrennt (<code>192.168.178.218,10.0.0.0/8</code>). Nur von dort wertet der Server den Kopf <code>X-Forwarded-For</code> aus – die Begrenzungen beim Anmelden, Registrieren und für Spieldaten richten sich dann nach der echten Absenderadresse.
      </p>
      <ul>
        <li>„Betrieb“ zeigt unter <b>Reverse-Proxy</b>, was eingetragen ist und welche Gegenstelle zuletzt einen weitergeleiteten Kopf geschickt hat (ausgewertet oder ignoriert). Sieht der Container statt des Proxys das Gateway der Docker-Brücke, steht hier dessen Adresse – sie lässt sich zusätzlich eintragen.</li>
        <li>Den Port 8081 sollte nur der Proxy erreichen: auf demselben Rechner mit <code>SIGNATUR_BIND=127.0.0.1</code>, sonst per Firewall auf die Adresse des Proxys beschränkt. Die README beschreibt beides.</li>
        <li>
          <code>TRUST_PROXY=1</code> ist ein Altwert: Er vertraut jeder Gegenstelle, und der Server warnt beim Start und im Admin-Bereich. Besser die Adresse eintragen.
        </li>
      </ul>

      <H2 id="admin-betrieb">Betrieb, Überwachung und Sicherung</H2>
      <p>
        „Betrieb“ zeigt oben die <b>Überwachung</b>: Alle 10 Minuten prüft der Server den Mailversand, den Lauf der Partie-Fristen, die Größe der Datenbank und das Alter der letzten Sicherung (älter als {SERVER.sicherungMaxH} Stunden gilt als Problem). Jeder Befund steht als „in Ordnung“, „Warnung“ oder „Problem“ dabei. Probleme gehen außerdem per Mail an <code>ADMIN_EMAIL</code> – beim Auftreten und, solange sie bestehen, höchstens alle 12 Stunden. Darunter folgen die Zahl offener Fehlerberichte, der Reverse-Proxy und die letzten Einträge des Wächters.
      </p>
      <p>
        Weiter unten stehen Version, Größe der Datenbank und die letzte Sicherung. Der Server sichert die Datenbank täglich in <code>data/sicherung</code> und hebt die Sicherungen 7 Tage auf (die neueste immer). „Sicherung jetzt“ legt sofort eine an – sinnvoll vor einem Update.
      </p>
      <Bild name="admin-betrieb-pc" legende={{ ueberwachung: "Überwachung: Befunde der letzten Prüfung.", proxy: "Reverse-Proxy: eingetragen und zuletzt gesehen.", betrieb: "Version, Datenbank, letzte Sicherung.", sicherung: "Sicherung jetzt anlegen." }} />
      <Merke titel="Sicherung zurückspielen">
        <p>Container anhalten (<code>docker compose stop</code>), die gewünschte Datei aus <code>data/sicherung</code> an die Stelle der Datenbank in <code>data</code> kopieren, Container wieder starten. Vorher die aktuelle Datenbank zur Seite legen.</p>
      </Merke>

      <H2 id="admin-waechter">Der Wächter auf dem Server-Rechner</H2>
      <p>
        Ist der Server selbst aus, kann er nichts melden. Dafür gibt es den Wächter <code>scripts/waechter.sh</code>: Per cron alle 5 Minuten fragt er den Server nach seinem Befinden (<code>/healthz</code>). Antwortet er zweimal nicht, startet der Wächter den Container neu (höchstens alle 15 Minuten) und meldet den Ausfall – und ebenso, wenn der Server wieder da ist. Gemeldet wird nur beim Wechsel, nicht alle 5 Minuten.
      </p>
      <ol className="schritte">
        <li>
          Ausführbar machen: <code>chmod +x ~/signatur/scripts/waechter.sh</code>
        </li>
        <li>
          Mit <code>crontab -e</code> (als der Benutzer, dem der Ordner gehört) die Zeile <code>*/5 * * * * ~/signatur/scripts/waechter.sh</code> ergänzen.
        </li>
        <li>
          Für Mails in <code>.env</code> eintragen: <code>WAECHTER_SMTP_URL</code> (z. B. <code>smtps://smtp.example.org:465</code>), <code>WAECHTER_SMTP_USER</code>, <code>WAECHTER_SMTP_PASS</code> und <code>WAECHTER_FROM</code>; Empfänger ist <code>ADMIN_EMAIL</code>. Ohne diese Angaben nimmt der Wächter <code>sendmail</code>, falls vorhanden.
        </li>
        <li>
          Testen: <code>SIGNATUR_PORT=1 ~/signatur/scripts/waechter.sh</code>, danach <code>cat ~/signatur/data/waechter.log</code> (der Test startet den Container neu).
        </li>
      </ol>
      <p>Jeder Ausfall steht in <code>data/waechter.log</code>. Der Server liest die Datei und zeigt neue Einträge unter „Betrieb“ (mit „Als gelesen markieren“); geht keine Mail hinaus, erfährst du so spätestens nach dem nächsten Start davon.</p>

      <H2 id="admin-fehler">Fehlerberichte der App</H2>
      <p>
        Stürzt die App bei einem Spieler ab, schickt sie einen Bericht ohne Personenbezug: Version, Bildschirm, gekürzter Fehlertext, Programmstelle ohne Adressen und Startwerte, grober Gerätetyp – ohne Konto, ohne Cookies, ohne IP-Adresse. „Fehler“ fasst gleiche Fehler zusammen (wie oft, zuerst, zuletzt) und zeigt auf Wunsch die Programmstelle. Mit „Erledigt“ markierst du einen Fehler; tritt er wieder auf, ist er wieder offen. Ein neuer Fehlertyp löst eine Mail an <code>ADMIN_EMAIL</code> aus (höchstens eine je Stunde). Berichte werden {SERVER.fehlerTage} Tage aufbewahrt.
      </p>
      <Bild name="admin-fehler-pc" legende={{ eintrag: "Ein Fehlertyp: Anzahl, Text, Version, Bildschirm, Gerät, zuerst und zuletzt.", erledigt: "Als erledigt markieren.", alle: "Auch erledigte zeigen." }} />

      <H2 id="admin-partien">Partien und gemeldete Nachrichten</H2>
      <p>
        „Partien“ listet die laufenden Partien mit Art, Spielern, Zug und Frist. Hängt eine Partie, lässt sie sich <b>abbrechen</b>; sie endet dann ohne Wertung, und beide Spieler bekommen Bescheid. Darunter stehen die <b>gemeldeten Nachrichten</b> aus „Gemeinsam“ – mit Partie, Absender und Text. „Entfernen“ blendet die Nachricht bei beiden Spielern aus, „Behalten“ schließt die Meldung, ohne etwas zu ändern.
      </p>
      <Bild name="admin-partien-pc" legende={{ partien: "Laufende Partien.", abbrechen: "Partie abbrechen (ohne Wertung).", gemeldet: "Gemeldete Nachricht.", entfernen: "Entfernen.", behalten: "Behalten." }} />

      <H2 id="admin-spieler">Spieler und Fahrten</H2>
      <ul>
        <li>
          <b>Spieler:</b> suchen, über „Bearbeiten“ sperren und freischalten, Kapitänsnamen ändern, eine Passwort-Rücksetzung per Mail auslösen, Konten löschen. Der einzige Admin kann sich nicht selbst löschen.
        </li>
        <li>
          <b>Fahrten:</b> eingereichte Fahrten sehen und Einträge aus der Bestenliste entfernen.
        </li>
      </ul>
      <Bild name="admin-spieler-pc" legende={{ suche: "Spieler suchen.", zeile: "Ein Spieler mit Status; „Bearbeiten“ klappt die Aktionen auf.", sperren: "Sperren oder entsperren." }} />
      <Bild name="admin-fahrten-pc" legende={{ fahrten: "Eingereichte Fahrten.", entfernen: "Eintrag aus der Bestenliste entfernen." }} />

      <H2 id="admin-statistik">Statistik der Spieldaten</H2>
      <p>
        „Statistik“ wertet die anonymen Spieldaten aus (Kapitel {kap("konto")}): Fahrten, Erfolgsquote und Abbruchquote, aufgeteilt nach Mission, Schauplatz, Schiff, Stufe, Modus oder einzelnen Feldern (Schiff × Schauplatz × Mission). Daneben steht der Zielwert aus der Simulation der Regeln – wahlweise für den vorsichtigen, den klugen Spieler oder die Mitte dazwischen – und die Abweichung in Prozentpunkten. Weicht eine Gruppe mit genug Fahrten deutlich ab, ist sie rot mit ⚑ markiert; die Schwelle steht unter der Tabelle. Der Zeitraum lässt sich eingrenzen (7 Tage, 30 Tage, alles); „CSV“ lädt die Rohdaten oder die Quoten herunter.
      </p>
      <Bild name="admin-statistik-pc" legende={{ zeitraum: "Zeitraum (Von/Bis, 7 Tage, 30 Tage, Alles).", summe: "Summe: Fahrten, Erfolg gegen Simulation, Abbrüche, Zahl der Markierungen.", auffaellig: "Auffällige Gruppe: Abweichung über der Schwelle.", csv: "CSV-Export." }} />
      <Merke titel="Was die Statistik nicht kann">
        <p>Die Daten enthalten weder Konto noch Startwert noch Befehle. Sie zeigen, <i>dass</i> eine Mission zu schwer oder zu leicht ist, nicht <i>wer</i> sie gespielt hat. Für Änderungen an den Regeln bleibt die Simulation maßgeblich.</p>
      </Merke>

      <H2 id="admin-anleitung">Diese Anleitung</H2>
      <p>
        Die Anleitung liegt unter <code>/anleitung/signatur-anleitung.pdf</code> und wird mit dem Spiel ausgeliefert. Vor jedem Release erzeugt <code>npm run anleitung</code> sie neu – mit den Zahlen der aktuellen Regeln und frischen Bildern aus dem Spiel. Ein Test prüft, dass ihre Version zur Version des Spiels passt.
      </p>
    </Kapitel>
  );
}
