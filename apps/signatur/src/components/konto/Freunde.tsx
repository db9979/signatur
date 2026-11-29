// Freunde per Kapitänsname: anfragen, annehmen, entfernen. Namen werden nur als Text angezeigt.
import { useCallback, useEffect, useState } from "react";
import { del, get, post } from "../../konto/api.ts";
import { Button, Card } from "../ui.tsx";
import { Field, Status, useBusy } from "./Feld.tsx";

interface Person {
  id: number;
  name: string;
}

export function Friends() {
  const [data, setData] = useState<{ friends: Person[]; incoming: Person[]; outgoing: Person[] }>({ friends: [], incoming: [], outgoing: [] });
  const [name, setName] = useState("");
  const b = useBusy();
  const load = useCallback(() => void get<typeof data>("/api/freunde").then(setData).catch(() => undefined), []);
  useEffect(load, [load]);
  const act = (fn: () => Promise<{ message?: string }>) => void b.run(fn, (r) => r.message).then(load);
  return (
    <Card title="Freunde">
      <p className="mb-2 text-xs text-ink2">Freunde bilden eine eigene Bestenliste. Später kommen auch Mitspieler aus Partien dazu.</p>
      <form
        className="grid grid-cols-[1fr_auto] items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          act(() => post("/api/freunde", { name }));
        }}
      >
        <Field label="Kapitänsname" value={name} onChange={setName} maxLength={20} testId="freund-name" />
        <Button onClick={() => act(() => post("/api/freunde", { name }))} testId="freund-anfragen">
          Anfragen
        </Button>
      </form>
      <Status s={b} />
      {data.incoming.length > 0 && (
        <ul className="mt-2 grid gap-1" data-testid="freund-anfragen-liste">
          {data.incoming.map((p) => (
            <li key={p.id} className="flex items-center gap-2 text-sm">
              <span className="min-w-0 flex-1 font-semibold">{p.name} möchte befreundet sein</span>
              <Button kind="ghost" onClick={() => act(() => post(`/api/freunde/${p.id}/annehmen`))}>
                Annehmen
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-2 grid gap-1 text-sm" data-testid="freunde-liste">
        {data.friends.map((p) => (
          <li key={p.id} className="flex items-center gap-2 border-t border-rule pt-1">
            <span className="min-w-0 flex-1">{p.name}</span>
            <button type="button" className="min-h-11 px-2 text-xs text-ink2 underline" onClick={() => act(() => del(`/api/freunde/${p.id}`))}>
              entfernen
            </button>
          </li>
        ))}
        {data.outgoing.map((p) => (
          <li key={p.id} className="flex items-center gap-2 border-t border-rule pt-1 text-ink2">
            <span className="min-w-0 flex-1">{p.name} (angefragt)</span>
          </li>
        ))}
        {!data.friends.length && !data.outgoing.length && <li className="text-ink2">Noch keine Freunde.</li>}
      </ul>
    </Card>
  );
}
