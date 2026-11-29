import { ShipSide } from "../../../../apps/signatur/src/components/schiffe/Seitenansicht.tsx";
import { kap } from "../ordnung.ts";
import { Begriff, Bild, BildZeile, H2, Kapitel, Merke, Tipp, Warnung } from "../bausteine.tsx";
import { DEPTH_NAMES, R, pct, sgn } from "../daten.ts";

const U = R.sub;
const SCHIFFE = ["korvette", "fregatte"] as const;
const TIEFEN = ["aufgetaucht", "sehrohr", "tief"] as const;

export function K12Schiffe() {
  const k = R.classes.korvette;
  const f = R.classes.fregatte;
  return (
    <Kapitel id="schiffe" titel="Die Schiffe" vorspann="Drei Klassen stehen dir zur Wahl: die kleine, unauffällige Korvette, die große, wehrhafte Fregatte und das U-Boot, das ganz eigenen Regeln folgt.">
      <div className="zwei">
        {SCHIFFE.map((c) => (
          <figure key={c} className="bild">
            <ShipSide cls={c} still className="kette-grafik" />
            <figcaption>{R.classes[c].name}</figcaption>
          </figure>
        ))}
      </div>
      <H2 id="schiffe-vergleich">Korvette und Fregatte im Vergleich</H2>
      <table>
        <thead>
          <tr>
            <th>Wert</th>
            <th className="z">Korvette</th>
            <th className="z">Fregatte</th>
          </tr>
        </thead>
        <tbody>
          {(
            [
              ["Rumpf", "hull"],
              ["Kommandopunkte je Zug", "kp"],
              ["Radar", "radar"],
              ["Infrarot", "ir"],
              ["Akustik", "akustik"],
              ["Magnetik", "magnetik"],
              ["Sicht", "sicht"],
              ["Fla-FK", "flaFk"],
              ["Täuschkörper-Salven", "decoys"],
            ] as const
          ).map(([name, key]) => (
            <tr key={key}>
              <td>{name}</td>
              <td className="z">{k[key]}</td>
              <td className="z">{f[key]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul>
        <li>
          <b>Korvette:</b> kleiner ({k.radar} Radar, {k.sicht} Sicht), aber lauter ({k.akustik} Akustik) und mit nur {k.hull} Rumpfpunkten – zwei Flugkörper ({R.damage.missile} je Treffer) sind fast das Ende. Gut für alle, die nicht gefunden werden wollen.
        </li>
        <li>
          <b>Fregatte:</b> größer auf dem Radar ({f.radar}) und gut zu sehen, aber leise ({f.akustik} Akustik), mit {f.hull} Rumpfpunkten und doppeltem Abwehrvorrat. Verzeiht mehr Fehler, fällt aber beim Stillliegen auf.
        </li>
      </ul>

      <H2 id="schiffe-uboot">Das U-Boot</H2>
      <p>
        Das U-Boot hat {R.classes.uboot.hull} Rumpfpunkte, {R.classes.uboot.kp} KP und fährt bis {R.speeds.aeusserste} Felder. Statt der Abstrahlung wählst du jeden Zug die <Begriff>Tiefe</Begriff>. Getaucht ist die Abstrahlung immer still; Störsender, Geschütz und Hubschrauber gibt es nicht.
      </p>
      <div className="zwei">
        {TIEFEN.map((d) => (
          <figure key={d} className="bild">
            <ShipSide cls="uboot" depth={d} layer still className="kette-grafik" />
            <figcaption>{DEPTH_NAMES[d]}</figcaption>
          </figure>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            <th>Tiefe</th>
            <th className="z">Radar</th>
            <th className="z">Sicht</th>
            <th className="z">IR</th>
            <th className="z">Akustik</th>
            <th className="z">Magnetik</th>
            <th>eigene Sensoren</th>
          </tr>
        </thead>
        <tbody>
          {TIEFEN.map((d) => {
            const v = U.depths[d];
            const z = (n: number) => (n === 0 ? "–" : n);
            return (
              <tr key={d}>
                <td>
                  <b>{DEPTH_NAMES[d]}</b>
                </td>
                <td className="z">{z(v.radar)}</td>
                <td className="z">{z(v.sicht)}</td>
                <td className="z">{z(v.ir)}</td>
                <td className="z">{v.akustik}</td>
                <td className="z">{R.classes.uboot.magnetik}</td>
                <td>{d === "aufgetaucht" ? `Radar, Ausguck, ESM, Sonar (${U.sonar.surfaced} Felder)` : d === "sehrohr" ? `Sehrohr (Sicht ${U.periscope}), ESM, Sonar` : "nur Sonar"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="klein">„–“ = für diese Sensoren nicht zu erfassen. Fahrt wirkt auf die Akustik wie bei Schiffen ({sgn(R.speedMods.schleich.akustik)} Schleich, {sgn(R.speedMods.aeusserste.akustik)} Äußerste), auf Radar, Sicht und IR nur aufgetaucht.</p>
      <ul>
        <li>
          <b>Tiefenwechsel</b> kostet {U.depthCost} Feld Bewegung je Stufe. <b>Tief</b> geht nur über Tiefwasser und in Engstellen.
        </li>
        <li>
          <b>Batterie</b> ({U.battery}, mit Zusatzbatterie {U.battery + U.batteryPlus}): Getaucht verbraucht jeder Zug Schleich {U.drain.schleich}, Marsch {U.drain.marsch}, Äußerste {U.drain.aeusserste}. Aufgetaucht lädt der Diesel {U.charge} je Zug. Ein Befehl, der die Batterie unter 0 brächte, ist nicht erlaubt: Leer heißt auftauchen oder schnorcheln.
        </li>
        <li>
          <b>Schnorcheln</b> ({U.snorkel.kp} KP, nur auf Sehrohrtiefe) lädt {U.charge}, kostet aber Akustik {sgn(U.snorkel.akustik)}, Radar {sgn(U.snorkel.radar)}, IR {sgn(U.snorkel.ir)} – mit radararmem Schnorchel ohne Radar- und IR-Aufschlag.
        </li>
        <li>
          <b>Sprungschicht:</b> Tief unter ihr ist das Boot für Schiffssonar {sgn(U.layerAkustik)} leiser (Kapitel {kap("umwelt")}).
        </li>
        <li>
          <b>Sonar:</b> Du hörst Überwasserschiffe bis {U.sonar.range} Felder (aufgetaucht {U.sonar.surfaced}, mit Schleppantenne +{U.sonar.antenne}). Bei Äußerster Fahrt ist das Sonar taub. Aktives Sonar eines Gegners hörst du bis {R.activeSonar.heardAt} Felder.
        </li>
      </ul>
      <BildZeile>
        <Bild name="uboot-blatt-handy" legende={{ tiefe: "Tiefe für den nächsten Zug.", batterie: "Batterie jetzt und nach dem Zug.", schnorcheln: "Schnorcheln (lädt, aber laut).", schicht: "Sprungschicht vorhanden?" }} />
        <Bild name="uboot-signatur-tief" unter="Signaturleiste in Tiefe „Tief“: nur Akustik und Magnetik sind zu erfassen." breite={80} />
      </BildZeile>

      <H2 id="schiffe-torpedo">Torpedos des U-Boots</H2>
      <p>
        Du hast {U.torpedoes} Torpedos (mit Zusatz +{U.torpedoPlus}). Ein Schuss kostet {U.torpedo.kp} KP und braucht eine eigene Ortung (Sonar, Sehrohr, Radar) eines Überwasserziels aus dem letzten Zug, höchstens {U.torpedo.range} Felder entfernt. Er trifft mit {pct(U.torpedo.hit)}, gegen Fregatte und Zerstörer mit {pct(U.torpedo.hitFregatte)}.
      </p>
      <Warnung titel="Der Schuss verrät dich">
        <p>Im Schusszug ist deine Akustik {sgn(U.torpedo.akustik)}, und die Küste bekommt sofort deinen Ort: Ihre Kette springt auf mindestens „Verfolgen“, mit Schütze auf „Melden“. Nach dem Schuss: absetzen, tief und leise.</p>
      </Warnung>
      <H2 id="schiffe-uabwehr">Abwehr gegen Torpedos (U-Boot)</H2>
      <ul>
        <li>Ausweichen bei Äußerster Fahrt (nur getaucht): {pct(U.evade.aeusserste)}</li>
        <li>
          Geräuschtäuschkörper (einer je Angriff): +{pct(U.evade.gtk)}
        </li>
        <li>Wechsel durch die Sprungschicht in diesem Zug: +{pct(U.evade.layer)}</li>
        <li>höchstens {pct(U.evade.max)} zusammen</li>
      </ul>
      <p>
        Schaden am U-Boot: Leichttorpedo {U.damage.leicht}, Schwergewichtstorpedo und Wasserbomben {U.damage.schwer}, Mine {U.damage.mine}, Flugkörper {U.damage.missile} (nur aufgetaucht). Bei {R.classes.uboot.hull} Rumpfpunkten ist fast jeder Torpedotreffer das Ende.
      </p>
      <Merke>
        <p>Das U-Boot gewinnt durch Geduld: tief, leise, mit Blick auf die Batterie. Auftauchen ist der gefährlichste Moment – plane ihn dort, wo niemand ist.</p>
      </Merke>
      <Tipp>
        <p>Gegen das U-Boot liegt die Schwelle um {R.thresholdMod.uboot} höher – jeder einzelne Wurf ist schwerer, dafür arbeiten mehr Sensoren zusammen. Sonarbojen und Magnetsensor des Flugzeugs setzt der Gegner nur ein, wenn er dich in den letzten 2 Zügen geortet hat – bleib ihm also gar nicht erst im Gedächtnis.</p>
      </Tipp>
    </Kapitel>
  );
}
