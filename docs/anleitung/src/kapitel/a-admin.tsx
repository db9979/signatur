import { Bild, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";

export function AnhangAdmin() {
  return (
    <Kapitel id="admin" nr="A" titel="Betrieb für Admins" vorspann="Der Server liefert das Spiel aus und verwaltet Konten, Bestenliste und Mails. Alles läuft in einem einzigen Container; die Daten liegen in einem Ordner neben dem Container. Dieser Anhang beschreibt Einrichtung und Verwaltung.">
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
          <code>MAIL_MODE</code>: <code>smtp</code> (Standard), <code>datei</code> (Testbetrieb: Mails landen als Datei in <code>data/mails</code>) oder <code>aus</code>. <code>TRUST_PROXY=1</code> hinter einem Reverse-Proxy, <code>COOKIE_SECURE</code> ist bei https automatisch an.
        </p>
      </Tipp>

      <H2 id="admin-codes">Einladungscodes</H2>
      <p>Neue Spieler brauchen einen Code. Unter „Codes“ legst du einen an – mit der Zahl der Nutzungen und einem Ablaufdatum. Die Liste zeigt, wie oft jeder Code genutzt wurde und von wem; ein Code lässt sich jederzeit sperren.</p>
      <Bild name="admin-codes-pc" legende={{ tabs: "Bereiche des Admin-Bereichs.", anzahl: "Wie oft der Code genutzt werden darf.", anlegen: "Code anlegen.", neu: "Der neue Code zum Weitergeben.", liste: "Alle Codes mit Nutzung, Ablauf, Sperren." }} />

      <H2 id="admin-mail">Mailserver</H2>
      <p>Unter „E-Mail“ trägst du den SMTP-Server ein: Adresse, Port, Verschlüsselung, Benutzer, Passwort und Absender. Das Passwort wird verschlüsselt gespeichert. „Testmail“ schickt dir eine Probe; das Versandprotokoll zeigt die letzten Mails mit Fehlern.</p>
      <Bild name="admin-mail-pc" legende={{ host: "SMTP-Server.", absender: "Absender der Mails.", speichern: "Speichern.", test: "Testmail an dich.", protokoll: "Versandprotokoll." }} />

      <H2 id="admin-betrieb">Betrieb und Sicherung</H2>
      <p>
        „Betrieb“ zeigt Version, Größe der Datenbank und die letzte Sicherung. Der Server sichert die Datenbank täglich in <code>data/sicherung</code> und hebt die Sicherungen 7 Tage auf (die neueste immer). „Sicherung jetzt“ legt sofort eine an – sinnvoll vor einem Update.
      </p>
      <Bild name="admin-betrieb-pc" legende={{ betrieb: "Version, Datenbank, letzte Sicherung.", sicherung: "Sicherung jetzt anlegen." }} />
      <Merke titel="Zurückspielen">
        <p>Container anhalten (<code>docker compose stop</code>), die gewünschte Datei aus <code>data/sicherung</code> an die Stelle der Datenbank in <code>data</code> kopieren, Container wieder starten. Vorher die aktuelle Datenbank zur Seite legen.</p>
      </Merke>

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
        „Statistik“ wertet die anonymen Spieldaten aus (Kapitel 15): Fahrten, Erfolgsquote und Abbruchquote, aufgeteilt nach Mission, Schauplatz, Schiff, Stufe, Modus oder einzelnen Feldern (Schiff × Schauplatz × Mission). Daneben steht der Zielwert aus der Simulation der Regeln – wahlweise für den vorsichtigen, den klugen Spieler oder die Mitte dazwischen – und die Abweichung in Prozentpunkten. Weicht eine Gruppe mit genug Fahrten deutlich ab, ist sie rot mit ⚑ markiert; die Schwelle steht unter der Tabelle. Der Zeitraum lässt sich eingrenzen (7 Tage, 30 Tage, alles); „CSV“ lädt die Rohdaten oder die Quoten herunter.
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
