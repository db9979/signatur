// Kurzbeschreibungen für die Auswahl (Schiff, Schauplatz, Mission) – Spieltexte, keine Regeln.
import type { MissionKey, ShipClass, TheaterKey } from "../../core.ts";

export const SHIP_TEXT: Record<ShipClass, string> = {
  korvette: "klein und leise, wenig Abwehr",
  fregatte: "zäh und gut bewaffnet, aber größer",
  uboot: "taucht: Tiefe statt Abstrahlung, Batterie, Torpedos",
};

export const THEATER_TEXT: Record<TheaterKey, string> = {
  sund: "zwei Landzungen, enge Durchfahrt",
  fjord: "gewundene tiefe Rinne zwischen Felswänden",
  inselkette: "drei Inselriegel mit engen Durchlässen",
  kueste: "Küste an einer Seite, Mole im Norden",
  offen: "kaum Land: Regen, Handelsschiffe und Schall als Deckung",
};

export const MISSION_TEXT: Record<MissionKey, string> = {
  durchbruch: "Den Nordrand erreichen, ohne gefunden zu werden.",
  lauschposten: "Ins Zielfeld, dort 3 Züge still liegen, dann zurück zum Südrand.",
  geleit: "Der Versorger folgt deiner Spur – beide müssen durch.",
  minenluecke: "Durch eine verminte Flachwasser-Durchfahrt; die Lücke ist nur vermutet.",
  abfangen: "Den Geleitzug mit einem Torpedo treffen, dann absetzen.",
  sperrlinie: "Durch die belauschte Enge zwischen zwei langen Inseln.",
  treffpunkt: "Zum Treffpunkt; die Übergabe gelingt nur ungesehen.",
  abschuetteln: "Ein Seefernaufklärer hat dich – bring jede Kette auf 0.",
};

export const DIFF_NAMES = { leicht: "leicht", normal: "normal", schwer: "schwer" } as const;
