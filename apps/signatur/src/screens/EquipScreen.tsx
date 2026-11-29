// Ausrüstung vor dem Auslaufen: 10 Punkte frei verteilen (Vorlage Abschnitt 8). Jede Ausrüstung höchstens einmal.
// Liste je Schiffsklasse über equipKeysFor (das U-Boot hat eine eigene); auch für die Erstausstattung im Feldzug.
import { useState } from "react";
import type { EquipKey, ShipClass } from "../core.ts";
import { RULES, equipCost, equipKeysFor } from "../core.ts";
import { Button, Card } from "../components/ui.tsx";

const SHIP_GROUPS: { title: string; keys: EquipKey[] }[] = [
  { title: "Signatur dauerhaft senken", keys: ["ram", "abgas", "entkopplung"] },
  { title: "Maßnahmen freischalten", keys: ["entmag", "stoer", "heli"] },
  { title: "Abwehr und Sensoren", keys: ["flaPlus", "tkPlus", "schlepptk", "schleppsonar", "minensonar"] },
];

const SUB_GROUPS: { title: string; keys: EquipKey[] }[] = [
  { title: "Leiser werden", keys: ["ubAnechoic", "ubSchnorchel", "entmag"] },
  { title: "Ausdauer und Gehör", keys: ["ubBatterie", "ubAntenne"] },
  { title: "Waffen und Abwehr", keys: ["ubTorpedo", "ubGtk"] },
];

export function EquipScreen(props: { cls: ShipClass; initial: EquipKey[]; onGo: (list: EquipKey[]) => void; onBack: () => void; backLabel?: string; goLabel?: string; note?: string }) {
  const [list, setList] = useState<EquipKey[]>(props.initial);
  const keys = equipKeysFor(props.cls);
  const GROUPS = props.cls === "uboot" ? SUB_GROUPS : SHIP_GROUPS;
  const max = RULES.equipment.points;
  const used = equipCost(list, RULES);
  const left = max - used;
  const toggle = (k: EquipKey) => setList((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));
  const c = RULES.classes[props.cls];
  return (
    <div className="mx-auto grid max-w-4xl gap-3 p-3" data-testid="ausruestung">
      <Card title="Ausrüstung">
        <p className="text-sm text-ink2">
          {c.name}: {max} Punkte frei verteilen.{" "}
          {props.cls === "uboot" ? "Ein leises Boot wird seltener gehört – und eine volle Batterie hält es länger unten." : "Leise Schiffe werden seltener gefunden – und täuschen besser, wenn sie doch gefunden werden."}
          {props.note ? ` ${props.note}` : ""}
        </p>
        <div className="sticky top-14 z-20 mt-2 flex items-center gap-2 rounded-lg border border-rule bg-inset px-3 py-2">
          <div className="flex flex-1 gap-0.5" aria-hidden="true">
            {Array.from({ length: max }, (_, i) => (
              <span key={i} className={`h-3 flex-1 rounded-sm ${i < used ? "bg-accent" : "bg-track"}`} />
            ))}
          </div>
          <span className="font-mono text-sm font-semibold" data-testid="punkte-frei">
            {left} von {max} frei
          </span>
        </div>
      </Card>
      <div className="grid gap-3 lg:grid-cols-3">
        {GROUPS.map((g) => (
          <Card key={g.title} title={g.title}>
            <div className="grid gap-1.5">
              {g.keys.filter((k) => keys.includes(k)).map((k) => {
                const it = RULES.equipment.items[k];
                const on = list.includes(k);
                const blocked = !on && it.cost > left;
                return (
                  <button
                    key={k}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    disabled={blocked}
                    onClick={() => toggle(k)}
                    data-testid={`ausruestung-${k}`}
                    className={`flex min-h-12 items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm disabled:opacity-40 ${on ? "border-moos bg-moos-bg" : "border-rule bg-card"}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight">
                        {on ? "● " : "○ "}
                        {it.name}
                      </span>
                      <span className="block text-xs text-ink2">{it.text}</span>
                    </span>
                    <span className="shrink-0 rounded border border-rule2 px-1.5 font-mono text-xs">{it.cost} P</span>
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button kind="ghost" onClick={props.onBack}>
          {props.backLabel ?? "Zurück zum Lagebrief"}
        </Button>
        <Button onClick={() => props.onGo(list)} testId="auslaufen">
          {props.goLabel ?? "Auslaufen"}
        </Button>
      </div>
    </div>
  );
}
