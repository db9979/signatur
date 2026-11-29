// Kurzanleitung im Menü.

export function Guide() {
  return (
    <details className="rounded-lg border border-rule bg-card p-2 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Kurzanleitung</summary>
      <ul className="mt-2 grid list-disc gap-1 pl-5">
        <li>Ziel: den Auftrag in der angegebenen Zugzahl erfüllen (meist den Ausgang im Norden erreichen).</li>
        <li>Jeder Sensor würfelt: 2W6 + deine Signatur − Entfernung. Erreicht er die Schwelle, hat er dich.</li>
        <li>Der Gegner (die Küste) führt eine Kette: Erfassen → Verfolgen → Melden → Zuweisen → Wirkung. Jede Stufe lässt sich brechen.</li>
        <li>Die Kettenanzeige zeigt nur, was du wissen kannst: Peilungen deines ESM (eigener Empfänger), abgefangene Meldungen, Feuerleitradar, Anflüge.</li>
        <li>Schnell ist laut, Radar an ist sichtbar, Radar aus macht die Warnzeit kurz.</li>
        <li>Land zwischen dir und einem Sensor schirmt ab. Bug oder Heck zum Radar macht dich kleiner – Marke antippen setzt die Bezugspeilung.</li>
        <li>Haken schlagen: nach einer Meldung mindestens 2 Hex mit ≥ 120° Kursänderung – die Meldung ist wertlos.</li>
        <li>Feuerleitradar geortet? Still und Kurs ändern bricht die Feuerlösung.</li>
        <li>Äußerste Fahrt geht nur im Tiefwasser, bei hohem Seegang gar nicht.</li>
        <li>Vor dem Auslaufen 10 Punkte Ausrüstung verteilen. Der Lagebrief kann Fehler enthalten (Normal 1, Schwer 2).</li>
        <li>Schnellboot oder Fischer gesichtet und höchstens 3 Hex entfernt? Das Bordgeschütz schaltet sie aus – das Mündungsfeuer verrät dich.</li>
        <li>Minen liegen nur im gekennzeichneten Flachwasser: Magnetik oder Akustik lösen sie aus. Nach einem Treffer stehen „Minen?“ auf den Nachbarfeldern.</li>
        <li>Karte am Handy: zwei Finger zoomen, ziehen verschiebt, Doppeltippen zeigt die ganze Karte.</li>
      </ul>
    </details>
  );
}
