import type { ReactNode } from "react";
import { Bild, BildZeile, H2, Kapitel, Tipp } from "../bausteine.tsx";
import { FELDER, MISSION_KEYS, R, THEATER_KEYS, felderVon, missionName, orteFuer, pct, schiffeFuer, sgn, spanne, theaterName, type MissionKey, type TheaterKey } from "../daten.ts";

const M = R.missions;
const E = R.escort;
const EV = R.ereignisse;

const ZIEL: Record<MissionKey, ReactNode> = {
  durchbruch: <>Vom Südrand bis zum Nordrand der Karte.</>,
  lauschposten: (
    <>
      Ins Zielfeld ({M.lauschposten.minDist}–{M.lauschposten.maxDist} Felder vom Start, nie Flachwasser), dort {M.lauschposten.quiet} Züge still liegen – ohne Bewegung, Abstrahlung still, U-Boot nicht aufgetaucht; die Züge müssen nicht hintereinander liegen. Danach zurück zum Südrand.
    </>
  ),
  geleit: (
    <>
      Ein Versorger (Rumpf {E.hull}, Radar {E.radar}, Sicht {E.sicht}, Akustik {E.akustik}) folgt dir automatisch bis {E.speed} Felder je Zug. <b>Beide</b> müssen den Nordrand erreichen. Seine Nahbereichsabwehr trifft mit {pct(E.ciws)}; deine Fla-FK schützen ihn, wenn er höchstens {E.flaCover} Felder entfernt ist.
    </>
  ),
  minenluecke: (
    <>
      Eine Reihe im mittleren Drittel der Karte ist eine flache, verminte Durchfahrt; nur ein Feld ist frei. Der Lagebrief nennt die Lücke mit {pct(M.minenluecke.gapHint)} richtig, sonst ein Nachbarfeld (Marke „Lücke?“).
    </>
  ),
  abfangen: <>Nur U-Boot: Ein Geleitzug quert die Karte; der Lagebrief nennt Feld und Zug, an dem er erwartet wird. Ein Torpedotreffer auf den Geleitzug, danach zum Nord- oder Südrand.</>,
  sperrlinie: <>Offene See: Nordrand durch die Enge zwischen zwei langen Inseln. Dort liegen eine Horchkette und U-Boot-Streifen.</>,
  treffpunkt: (
    <>
      Offene See: ab einem bestimmten Zug im Zielfeld stehen – in einem Zug <b>ohne jeden Kontakt</b>. Sonst dreht der Versorger ab und versucht es im nächsten Zug; das Fenster ist {M.treffpunkt.window} Züge lang.
    </>
  ),
  abschuetteln: (
    <>
      Offene See: Du startest mit Kette {M.abschuetteln.startChain}, ein Aufklärer hält Fühlung. Er muss nach {M.abschuetteln.shadowTurns} Zügen abdrehen, die Ablösung kommt {M.abschuetteln.reliefAfter} Züge später. Erfüllt, sobald am Ende eines Zugs <b>jede</b> Kette auf 0 steht.
    </>
  ),
};

const TIPP: Record<MissionKey, string> = {
  durchbruch: "Weg hinter Land planen, Engstellen zügig durchfahren, Zeit für einen Haken einplanen.",
  lauschposten: "Beim Stillliegen zählen Signaturen, die du nicht abstellen kannst: Radar und Sicht. Nachts und hinter Land liegen.",
  geleit: "Der Versorger ist größer als du – die Gegner sehen meist ihn zuerst. Langsam genug fahren, dass er dicht bleibt.",
  minenluecke: "Nicht blind dem Lagebrief glauben: vor der Lücke halten, mit Minenmeidesonar oder vorsichtig schleichend und entmagnetisiert durch.",
  abfangen: "Pünktlich am erwarteten Feld sein, getaucht horchen, schießen und sofort tief absetzen.",
  sperrlinie: "Die Horchkette hört nur Akustik: Schleichfahrt in der Enge. Satellitenüberflüge im Lagebrief beachten.",
  treffpunkt: "Früh in der Nähe sein, in Deckung warten (Regen, Handelsschiffe) und erst im Fenster ins Zielfeld.",
  abschuetteln: "Weg vom Aufklärer, in Regen oder Handelsschiff-Schatten, still – die Kette muss von selbst fallen.",
};

const BILD: Record<TheaterKey, string> = {
  sund: "zwei Landzungen erzwingen einen Zickzack",
  fjord: "gewundene, schmale Tiefwasserrinne zwischen Felswänden, Seitenarme, flache Schwelle an der Mündung",
  inselkette: "drei Inselriegel quer zur Fahrt, Durchlässe als Engstellen, Flachwasser um die Inseln",
  kueste: "Küste an einer Seite, offene See an der anderen, im Norden eine Mole mit enger Einfahrt",
  offen: "kaum Land; Deckung durch Regenschauer, Handelsschiffe und Schallbereiche",
};

export function K13Missionen() {
  return (
    <Kapitel id="missionen" titel="Missionen und Schauplätze" vorspann={`${MISSION_KEYS.length} Missionen auf ${THEATER_KEYS.length} erfundenen Schauplätzen. Karten, Gegner und Wetter entstehen aus dem Startwert – keine Fahrt gleicht der anderen. Die Zugzahl richtet sich nach dem kürzesten Weg: etwa ${pct(R.turnRule.pathShare)} der Marschreichweite, zwischen ${R.turnRule.min} und ${R.turnRule.max} Zügen.`}>
      <H2 id="missionen-schauplaetze">Schauplätze</H2>
      <table>
        <thead>
          <tr>
            <th>Schauplatz</th>
            <th>Bild</th>
            <th className="z">Karte</th>
            <th className="z">Schicht</th>
            <th className="z">Schwelle</th>
          </tr>
        </thead>
        <tbody>
          {THEATER_KEYS.map((t) => (
            <tr key={t}>
              <td>
                <b>{theaterName(t)}</b>
                <br />
                <span className="klein">{R.theaters[t].place}</span>
              </td>
              <td>{BILD[t]}</td>
              <td className="z">
                {R.theaters[t].cols}×{R.theaters[t].rows}
              </td>
              <td className="z">{pct(R.theaters[t].layer)}</td>
              <td className="z">{sgn(R.thresholdMod.theater[t])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="klein">
        Karte: Spalten × Reihen (Grundgröße). Geleit vergrößert auf mindestens {R.sizes.geleit.cols}×{R.sizes.geleit.rows}, das U-Boot auf {R.sizes.uboot.cols}×{R.sizes.uboot.rows} (im Sund {R.sizes.ubootSund.cols}×{R.sizes.ubootSund.rows}). Schicht: Wahrscheinlichkeit einer Sprungschicht. Schwelle: Aufschlag auf die Entdeckungsschwelle (+ = schwerer zu finden).
      </p>

      <H2 id="missionen-liste">Die Missionen</H2>
      {MISSION_KEYS.map((m) => {
        const f = felderVon(m);
        const turns = spanne(Math.min(...f.map((x) => x.minTurns)), Math.max(...f.map((x) => x.maxTurns)));
        const sizes = [...new Set(f.map((x) => `${x.cols}×${x.rows}`))].join(", ");
        return (
          <div key={m} className="kasten beispiel ganz" style={{ marginBottom: "3mm" }} id={`mission-${m}`}>
            <div className="k-titel">{missionName(m)}</div>
            <p>{ZIEL[m]}</p>
            <p className="klein">
              Schiffe: {schiffeFuer(m)} · Schauplätze: {orteFuer(m)} · Züge: {turns} · Karten: {sizes} · Schwelle {sgn(R.thresholdMod.mission[m])}
            </p>
            <p>
              <b>Tipp:</b> {TIPP[m]}
            </p>
          </div>
        );
      })}

      <H2 id="missionen-tabelle">Zugzahl je Schauplatz</H2>
      <p>Typische Zugzahl (Normal, aus jeweils mehreren Karten gerechnet) für Korvette/Fregatte bzw. U-Boot. „–“: Mission dort nicht möglich.</p>
      <table>
        <thead>
          <tr>
            <th>Mission</th>
            {THEATER_KEYS.map((t) => (
              <th key={t} className="z">
                {theaterName(t)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MISSION_KEYS.map((m) => (
            <tr key={m}>
              <td>{missionName(m)}</td>
              {THEATER_KEYS.map((t) => {
                const s = FELDER.find((x) => x.mission === m && x.theater === t && x.cls === "korvette");
                const u = FELDER.find((x) => x.mission === m && x.theater === t && x.cls === "uboot");
                const txt = [s ? spanne(s.minTurns, s.maxTurns) : "–", u ? spanne(u.minTurns, u.maxTurns) : "–"].join(" / ");
                return (
                  <td key={t} className="z">
                    {txt === "– / –" ? "–" : txt}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Bild name="lauschposten-pc" legende={{ ziel: "Zielfeld des Lauschpostens.", auftrag: "Auftrag mit verbleibenden Zügen.", stand: "Wie viele stille Züge schon gelungen sind." }} />
      <Bild name="geleit-pc" legende={{ versorger: "Der Versorger folgt deiner Spur.", schiff: "Dein Schiff.", stand: "Rumpf des Versorgers." }} />
      <Bild name="minenluecke-lagebrief-pc" legende={{ luecke: "Vermutete Lücke („Lücke?“) – stimmt nicht immer.", text: "Lagetext mit Hinweis auf die Lücke." }} />

      <H2 id="missionen-befehl">Einsatzbefehl</H2>
      <p>
        Jede Fahrt beginnt mit einem <b>Einsatzbefehl</b> im Stil eines Funkspruchs: Zeitgruppe, Absender, dein Schiff mit Namen und Rufzeichen, der Deckname der Operation. Er gliedert sich in <b>Lage</b> (vermutete Gegner aus dem Lagebrief – mit dessen Fehlern – und das Wetter laut Vorhersage), <b>Auftrag</b>, <b>Durchführung</b> (ein Hinweis zu Schiff, Mission und Lage) und <b>Besonderes</b> (ein Nebenziel, wenn es mit dem Befehl kommt, und vage Andeutungen wie „Mit Verstärkung des Gegners ist zu rechnen.“). Die wahre Lage verrät er nie. Während der Fahrt findest du ihn beim Auftrag (am Handy: Auftragsplakette antippen).
      </p>
      <BildZeile>
        <Bild name="einsatzbefehl-pc" unter="Einsatzbefehl beim Auftrag (PC)." breite={80} />
        <Bild name="offen-auftrag-handy" legende={{ auftrag: "Auftrag in der Tafel „Auftrag“.", plan: "Überflugplan der Satelliten (offene See)." }} />
      </BildZeile>

      <H2 id="missionen-ereignisse">Ereignisse, Nebenziele und Reparatur</H2>
      <p>
        Unterwegs kann sich die Lage ändern. Wie viele Ereignisse eine Fahrt hat, entscheidet der Startwert: keins, eins oder zwei ({pct(EV.count[0]!)} / {pct(EV.count[1]!)} / {pct(EV.count[2]!)}); auf Leicht und in der Schnellfahrt höchstens eins. Ein Ereignis wirkt frühestens ab Zug {EV.from} und spätestens {EV.endGap} Züge vor Schluss und kündigt sich als Funkspruch in der Rückmeldung an. Solange eines läuft, trägt die Auftragsplakette ein Zeichen (Befehl, Nebenziel, Notruf, Ausfall).
      </p>
      <table>
        <thead>
          <tr>
            <th>Ereignis</th>
            <th>Was passiert</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <b>Neuer Befehl</b>
            </td>
            <td>Das Ziel wird um höchstens {EV.neuerBefehl.maxShift} Felder verlegt oder die Ausfahrt auf einen Abschnitt beschränkt; dafür gibt es {EV.neuerBefehl.extraTurns} Zug mehr.</td>
          </tr>
          <tr>
            <td>
              <b>Nebenziel</b> (freiwillig)
            </td>
            <td>
              Eine markierte Stelle selbst aufklären, einen Fischer unbemerkt passieren oder {EV.nebenziel.funkstille} Züge Funkstille in Folge halten. Bonus <b>+{EV.nebenziel.bonus}</b> Punkte.
            </td>
          </tr>
          <tr>
            <td>
              <b>Verstärkung</b>
            </td>
            <td>Ein weiterer Gegner erscheint am Nordrand; {EV.verstaerkung.warn} Züge vorher meldet eine Peilung, woher er kommt.</td>
          </tr>
          <tr>
            <td>
              <b>Notruf</b> (freiwillig)
            </td>
            <td>
              Ein Handelsschiff in Not nahe deinem Weg. Bergen: einen Zug höchstens {EV.notruf.near} Feld neben ihm beenden, mit höchstens 1 Feld Fahrt, binnen {EV.notruf.window} Zügen – in diesem Zug Sicht {sgn(EV.notruf.sicht)}. Bonus <b>+{EV.notruf.bonus}</b> („Seemannschaft“).
            </td>
          </tr>
          <tr>
            <td>
              <b>Technischer Ausfall</b>
            </td>
            <td>
              Radar oder Antrieb fallen {EV.ausfall.turns} Züge aus (Abstrahlung höchstens begrenzt bzw. höchstens Marschfahrt). Unter Maßnahmen erscheint <b>Reparatur</b> für {EV.ausfall.repairKp} KP; sie wirkt ab dem nächsten Zug.
            </td>
          </tr>
          <tr>
            <td>
              <b>Wetterumschwung</b>
            </td>
            <td>Das Wetter wechselt anders als vorhergesagt; {EV.wetter.warn} Züge vorher angekündigt.</td>
          </tr>
        </tbody>
      </table>
      <p className="klein">Boni zählen zu Punkten und Erfahrung, nicht zum Erfolg der Mission – und nicht, wenn das Schiff sinkt. Die Nachbesprechung zeigt, welche Nebenziele gelungen sind.</p>
      <Tipp titel="Startwert teilen">
        <p>Wer denselben Startwert, dasselbe Schiff, denselben Schauplatz, dieselbe Mission und Schwierigkeit wählt, fährt genau dieselbe Lage. So könnt ihr euch zu zweit an derselben Fahrt messen.</p>
      </Tipp>
    </Kapitel>
  );
}
