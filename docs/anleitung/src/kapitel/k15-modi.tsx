import { Bild, BildZeile, H2, KapVerweis, Kapitel, Merke, Tipp } from "../bausteine.tsx";
import { AWARDS, R, STUFE_NAMEN, missionName, sgn, theaterName } from "../daten.ts";

const D = R.daily;
const C = R.campaign;
const L = R.laufbahn;
const S = R.schnell;
const zahl = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
const MODUS: Record<string, string> = { normal: "freie Fahrt", schnell: "Schnellfahrt", tagesfahrt: "Tagesfahrt", feldzug: "Feldzug" };

/** Freischaltungen eines Dienstgrads als Text (aus RULES.laufbahn). */
function frei(i: number): string {
  const u = L.unlocks[i]!;
  const teile = [
    ...u.ships.map((k) => (k === "uboot" ? `U-Boot (zunächst ${(Object.keys(L.ubootTheatersFrom) as (keyof typeof L.ubootTheatersFrom)[]).filter((t) => L.ubootTheatersFrom[t] === i).map(theaterName).join(" und ")})` : R.classes[k].name)),
    ...u.theaters.map(theaterName),
    ...u.missions.map(missionName),
    ...u.difficulties.map((d) => STUFE_NAMEN[d]),
    ...u.modes.map((m) => MODUS[m] ?? m),
  ];
  if (u.ships.length === 0 && Object.values(L.ubootTheatersFrom).some((v) => v === i) && !L.unlocks.slice(0, i).every((x) => !x.ships.includes("uboot"))) teile.push("U-Boot überall");
  if (i === L.ranks.length - 1) teile.push("eigenes Abzeichen und Auszeichnung");
  return teile.join(", ") || "–";
}

const TAGE = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

export function K15Modi() {
  const woche = [1, 2, 3, 4, 5, 6, 0];
  return (
    <Kapitel id="modi" titel="Laufbahn, Schnellfahrt, Tagesfahrt, Feldzug, Auszeichnungen" vorspann="Neben der freien Fahrt gibt es einiges, das dich länger beschäftigt: eine Laufbahn vom Fähnrich zum Flottillenadmiral, die kurze Schnellfahrt, jeden Tag eine neue Fahrt für alle, Feldzüge mit einem Schiff über mehrere Fahrten und Auszeichnungen für besondere Leistungen.">
      <H2 id="modi-laufbahn">Laufbahn und Dienstgrade</H2>
      <p>
        Jede Fahrt bringt <b>Erfahrung</b>: die Punkte der Fahrt, dazu +{L.firstBonus} für jede Mission, jeden Schauplatz und jedes Schiff, die du zum ersten Mal bestehst, und +{L.dailyBonus} für jede Tagesfahrt. Die Schnellfahrt bringt die Hälfte der Punkte und keine Erstbestanden-Zuschläge. Auch die Einführung zählt als erste Fahrt. Mit genug Erfahrung steigst du im <b>Dienstgrad</b> auf – und jeder Dienstgrad schaltet Neues frei:
      </p>
      <table>
        <thead>
          <tr>
            <th>Dienstgrad</th>
            <th className="z">Erfahrung</th>
            <th>schaltet frei</th>
          </tr>
        </thead>
        <tbody>
          {L.ranks.map((r, i) => (
            <tr key={r.key}>
              <td>
                <b>{r.name}</b>
              </td>
              <td className="z">{zahl(r.xp)}</td>
              <td>{frei(i)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Gesperrte Inhalte tragen auf der Startseite ein Schloss mit dem Dienstgrad, ab dem sie offen sind. Die Karte <b>Laufbahn</b> auf der Startseite zeigt deinen Dienstgrad, den Balken bis zum nächsten und schlägt die <b>nächste Fahrt</b> vor: erst eine knapp gescheiterte Fahrt zum Wiederholen, dann neu Freigeschaltetes, dann noch nicht Bestandenes; bis drei Fahrten bestanden sind auf Leicht, danach auf Normal. Die Seite <b>Laufbahn</b> (Menü) zeigt alle Dienstgrade, die Erfahrung deiner letzten Fahrten und den Schalter <b>Alles freischalten</b>: Damit kannst du sofort alles spielen – gesperrte Inhalte bringen dann aber keine Erfahrung.
      </p>
      <Bild name="laufbahn-handy" legende={{ zurueck: "Rückweg zum Start.", dienstgrad: "Dein Dienstgrad, Fahrten und Erfahrung.", balken: "Erfahrung bis zum nächsten Dienstgrad.", leiter: "Alle Dienstgrade mit Schwelle und Freischaltungen; der jetzige ist hervorgehoben." }} />

      <H2 id="modi-schnell">Schnellfahrt</H2>
      <p>
        Für zwischendurch: Unter „Freie Fahrt“ wählst du <b>Schnellfahrt</b> statt „Normale Fahrt“. Die Karte ist nur {S.cols}×{S.rows} Felder groß, die Fahrt dauert {S.turnsMin}–{S.turnsMax} Züge, und es gibt {S.threatsMin}–{S.threatsMax} Bedrohungen (Leicht {S.byDifficulty.leicht.min}, Normal {S.byDifficulty.normal.min}–{S.byDifficulty.normal.max}, Schwer {S.byDifficulty.schwer.min} mit mindestens {S.byDifficulty.schwer.shooters} Schützen). Weil weniger Gegner da sind, sehen die Sensoren schärfer (Schwelle {sgn(S.thresholdMod)}). Alle Schiffe und Missionen außer {missionName("sperrlinie")} sind möglich; auf Leicht gibt es höchstens ein Ereignis. Die Bestenliste hat für die Schnellfahrt eine eigene Wertung „Schnell“.
      </p>

      <H2 id="modi-tag">Tagesfahrt</H2>
      <p>
        Jeden Tag gibt es genau eine Tagesfahrt – für alle Spieler dieselbe. Der Tag wechselt um Mitternacht deutscher Zeit. Schiff und Schauplatz wechseln jeden Tag reihum ({D.classes.map((c) => R.classes[c].name).join(" → ")}; {D.theaters.map(theaterName).join(" → ")}), die Mission wird aus den passenden gezogen. Die Schwierigkeit hängt vom Wochentag ab:
      </p>
      <table className="ganz">
        <thead>
          <tr>
            {woche.map((w) => (
              <th key={w}>{TAGE[w]!.slice(0, 2)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {woche.map((w) => (
              <td key={w}>{STUFE_NAMEN[D.difficulty[w]!]}</td>
            ))}
          </tr>
        </tbody>
      </table>
      <BildZeile>
        <Bild name="tagesfahrt-karte" unter="Die Tagesfahrt auf der Startseite." breite={80} />
        <Bild name="tagesfahrt-gefahren" unter="Nach der Fahrt: Ergebnistext zum Teilen." breite={80} />
      </BildZeile>
      <p>
        Jede Tagesfahrt kannst du einmal fahren. Danach zeigt die Startseite dein Ergebnis als Text zum Teilen, z. B. „Signatur 9.12. · {theaterName("inselkette")} · {missionName("durchbruch")} · Korvette · normal · Erfüllt in 11 Zügen · 0 Treffer · Kette ▁▁▂▃▂▁ max. 3 · 640 Punkte (Lotse)“. Die kleinen Balken zeigen die höchste Kette in jedem Zug. Mit Konto kannst du sie in die Bestenliste einreichen.
      </p>
      <p>
        <b>Welcher Versuch zählt?</b> Bist du angemeldet und online, holt das Spiel beim Auslaufen ein <b>Start-Token</b> vom Server. Für die Tagesliste zählt nur die Fahrt mit dem ersten Token deines Kontos an diesem Tag – also der erste begonnene Versuch, nicht der beste. Ohne Konto oder offline bleibt die Tagesfahrt spielbar und lässt sich später einreichen; sie zählt dann aber nur für die <b>Bestwerte</b> (Liste „Ewig“), nicht für „Heute“ und „Woche“. Nach dem Einreichen sagt das Spiel, wofür die Fahrt gezählt hat.
      </p>

      <H2 id="modi-feldzug">Feldzug und Werft</H2>
      <p>
        Ein Feldzug sind <b>
          {C.minLegs} bis {C.maxLegs} Fahrten
        </b>{" "}
        mit demselben Schiff. Der Schauplatz wechselt reihum, die Missionen möglichst ohne Wiederholung. Das erste Drittel ist leicht, die letzte Fahrt (oder das letzte Viertel) schwer, dazwischen normal.
      </p>
      <ul>
        <li>
          <b>Was bleibt:</b> Schaden am Rumpf, Fla-FK und Täuschkörper (U-Boot: Torpedos, Geräuschtäuschkörper), der Vorrat der eigenen Waffen (Seezielflugkörper, Leichttorpedos, Minen) und die Ausrüstung. Feuer wird gelöscht, die Batterie geladen.
        </li>
        <li>
          <b>Werftpunkte</b> nach jeder Fahrt: {C.points.base}, bei Erfolg +{C.points.success}, als Lotse +{C.points.lotse}, als Schatten +{C.points.schatten}. Übrige Punkte bleiben für später.
        </li>
        <li>
          <b>Werft:</b> 1 Punkt kauft 1 Rumpfpunkt, {C.costs.fla} Fla-FK, {C.costs.decoy} Täuschkörpersalve, {C.costs.torpedo} Torpedos oder {C.costs.gtk} Geräuschtäuschkörper. Waffen lädt die Werft bis zum vollen Vorrat nach (<KapVerweis id="waffen" ziel="waffen-werft" />). Ausrüstung kostet ihre Punkte (an Bord höchstens {R.equipment.points}); Ausbauen bringt nichts zurück.
        </li>
        <li>
          <b>Ende:</b> nach der letzten Fahrt oder wenn das Schiff sinkt. Endwertung = Summe der Fahrtwertungen + {C.bonus.perSuccess} je erfüllter Mission + {C.bonus.survived}, wenn das Schiff übersteht.
        </li>
      </ul>
      <BildZeile>
        <Bild name="werft-handy" legende={{ punkte: "Werftpunkte und Kosten des Auftrags.", rumpf: "Rumpf reparieren.", fla: "Fla-FK nachladen.", fahrten: "Bisherige Fahrten des Feldzugs."}} />
        <Bild name="feldzug-stand" unter="Der laufende Feldzug auf der Startseite." breite={80} />
      </BildZeile>
      <Merke>
        <p>Im Feldzug zählt Überleben mehr als Tempo: Jeder Treffer fehlt dir in allen folgenden Fahrten. Repariere zuerst den Rumpf, dann den Abwehrvorrat.</p>
      </Merke>

      <H2 id="modi-auszeichnungen">Auszeichnungen und Statistik</H2>
      <p>Auszeichnungen gibt es nur für Messbares. Sie werden nach jeder Fahrt geprüft und bleiben in deinem Browser (mit Konto auch im Konto).</p>
      <table>
        <thead>
          <tr>
            <th>Auszeichnung</th>
            <th>Bedingung</th>
          </tr>
        </thead>
        <tbody>
          {AWARDS.map((a) => (
            <tr key={a.key}>
              <td>
                <b>{a.name}</b>
              </td>
              <td>
                {a.text.charAt(0).toUpperCase() + a.text.slice(1)}
                {a.missions ? ` (nur ${a.missions.map(missionName).join(", ")})` : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Bild name="auszeichnungen-handy" legende={{ auszeichnungen: "Errungene Auszeichnungen.", statistik: "Statistik über alle Fahrten.", bestwerte: "Bestwerte je Schiff, Schwierigkeit und Mission." }} />
      <Tipp titel="Spürnase">
        <p>Für „Spürnase“ musst du jeden Gegner, den der Lagebrief verschwiegen hat, selbst aufklären – durch Sichtung, Radar, Sonar oder Hubschrauber. Auf Normal und Schwer lohnt sich dafür der Bordhubschrauber.</p>
      </Tipp>
    </Kapitel>
  );
}
