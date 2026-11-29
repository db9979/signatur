// Erklärgrafiken der Anleitung (eigene Zeichnungen, Farben wie im Spiel): die fünf Glieder der Kette, die
// Entdeckungsformel, die Warnzeit-Stufen und eine Wahrscheinlichkeitstabelle für 2W6.
import { R, pct } from "./daten.ts";

const LINKS = [
  { name: "Erfassen", text: "Ein Sensor hat etwas bemerkt.", farbe: "#a37f2c" },
  { name: "Verfolgen", text: "Die Spur wird gehalten.", farbe: "#a8321f" },
  { name: "Melden", text: "Die Spur geht an eine Waffe.", farbe: "#a8321f" },
  { name: "Zuweisen", text: "Die Waffe hat eine Feuerlösung.", farbe: "#a8321f" },
  { name: "Wirkung", text: "Abschuss – Anflug!", farbe: "#d0241a" },
];

/** Die fünf Glieder der Kette als Kettenglieder, darunter je ein Satz. */
export function KettenGrafik() {
  const w = 174;
  const step = w / 5;
  return (
    <svg className="kette-grafik" viewBox={`0 0 ${w} 46`} role="img" aria-label="Die fünf Glieder der Kette: Erfassen, Verfolgen, Melden, Zuweisen, Wirkung">
      {LINKS.map((l, i) => {
        const x = i * step + step / 2;
        return (
          <g key={l.name}>
            {i < 4 && <rect x={x + 9} y={9.2} width={step - 18} height={1.6} rx={0.8} fill="#b9ab8a" />}
            <rect x={x - 11} y={3} width={22} height={14} rx={7} fill="none" stroke={l.farbe} strokeWidth={2.2} />
            <text x={x} y={12.2} textAnchor="middle" fontSize={5.2} fontWeight={600} fill={l.farbe} fontFamily="IBM Plex Mono, monospace">
              {i + 1}
            </text>
            <text x={x} y={25} textAnchor="middle" fontSize={4.4} fontWeight={600} fill="#14243a" fontFamily="Fraunces, serif">
              {l.name}
            </text>
            <foreignObject x={x - step / 2 + 1} y={27.5} width={step - 2} height={18}>
              <div style={{ fontSize: "3.2px", lineHeight: 1.3, textAlign: "center", color: "#4a5568", fontFamily: "IBM Plex Sans, sans-serif" }}>{l.text}</div>
            </foreignObject>
          </g>
        );
      })}
    </svg>
  );
}

/** Formel des Entdeckungswurfs als Bausteine. */
export function FormelGrafik() {
  const parts = [
    { t: "2 Würfel", s: "2 bis 12", c: "#24507a" },
    { t: "+ Signatur", s: "1 bis 6", c: "#2f6b4f" },
    { t: "− Entfernung", s: "in Feldern", c: "#7e5a1e" },
    { t: "≥ Schwelle", s: `z. B. ${R.threshold.normal} (Normal)`, c: "#a8321f" },
  ];
  return (
    <svg className="kette-grafik" viewBox="0 0 174 22" role="img" aria-label="Zwei Würfel plus Signatur minus Entfernung, mindestens Schwelle">
      {parts.map((p, i) => (
        <g key={p.t} transform={`translate(${i * 43.5 + 1} 1)`}>
          <rect width={41.5} height={20} rx={3} fill="#fffdf8" stroke={p.c} strokeWidth={0.6} />
          <text x={20.75} y={9} textAnchor="middle" fontSize={5.2} fontWeight={600} fill={p.c} fontFamily="IBM Plex Sans, sans-serif">
            {p.t}
          </text>
          <text x={20.75} y={15.5} textAnchor="middle" fontSize={3.6} fill="#4a5568" fontFamily="IBM Plex Sans, sans-serif">
            {p.s}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Wahrscheinlichkeit, mit 2W6 mindestens n zu werfen. */
export function atLeast(n: number): number {
  let ok = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b >= n) ok++;
  return ok / 36;
}

/** Tabelle: Was muss der Wurf schaffen, und wie oft gelingt das? */
export function WurfTabelle({ schwelle }: { schwelle: number }) {
  const rows = [] as { bedarf: number; p: number }[];
  for (let need = 2; need <= 12; need++) rows.push({ bedarf: need, p: atLeast(need) });
  return (
    <table className="ganz">
      <thead>
        <tr>
          <th>Signatur − Entfernung</th>
          {[4, 3, 2, 1, 0, -1, -2].map((d) => (
            <th key={d} className="z">
              {d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "0"}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Wurf muss mindestens</td>
          {[4, 3, 2, 1, 0, -1, -2].map((d) => (
            <td key={d} className="z">
              {Math.max(2, schwelle - d)}
            </td>
          ))}
        </tr>
        <tr>
          <td>Der Sensor findet dich mit</td>
          {[4, 3, 2, 1, 0, -1, -2].map((d) => (
            <td key={d} className="z">
              <b>{pct(atLeast(schwelle - d))}</b>
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** Warnzeit: drei Stufen mit den Abwehrschritten. */
export function WarnzeitGrafik() {
  const d = R.defense;
  const stufen = [
    { name: "lang", wann: `Radar frei, Schütze ≥ ${d.longMinDist} Felder`, schritte: ["Flugabwehr-FK", "Täuschkörper", "Nahbereich"] },
    { name: "normal", wann: "alles dazwischen", schritte: ["Täuschkörper", "Nahbereich"] },
    { name: "kurz", wann: `Abstrahlung still oder Schütze ≤ ${d.shortMaxDist} Felder`, schritte: ["Nahbereich"] },
  ];
  return (
    <svg className="kette-grafik" viewBox="0 0 174 40" role="img" aria-label="Warnzeit lang, normal, kurz" style={{ width: "135mm" }}>
      {stufen.map((s, i) => (
        <g key={s.name} transform={`translate(0 ${i * 13})`}>
          <text x={0} y={7.5} fontSize={4.6} fontWeight={600} fill="#14243a" fontFamily="Fraunces, serif">
            {s.name}
          </text>
          <text x={0} y={11.4} fontSize={2.9} fill="#4a5568" fontFamily="IBM Plex Sans, sans-serif">
            {s.wann}
          </text>
          {s.schritte.map((t, j) => (
            <g key={t} transform={`translate(${62 + (3 - s.schritte.length + j) * 37.5} 1.5)`}>
              <rect width={35} height={9} rx={2} fill={t === "Nahbereich" ? "#e8eff6" : t === "Täuschkörper" ? "#f6efdc" : "#e9f2eb"} stroke="#b9ab8a" strokeWidth={0.3} />
              <text x={17.5} y={6} textAnchor="middle" fontSize={3.6} fill="#14243a" fontFamily="IBM Plex Sans, sans-serif">
                {t}
              </text>
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
