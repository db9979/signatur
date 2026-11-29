// Die Fahrt: Karte (Ziel antippen), Signaturleiste, Haltung, Meldungen, Zug ausführen.
import { useMemo, useState } from "react";
import type { GameState, Hex, Orders } from "../core.ts";
import { RULES, allowedSpeeds, aspectFor, bearing, envOf, forecast, key, movePaths, resolveTurn, threshold, validateOrders } from "../core.ts";
import { HexMap } from "../components/HexMap.tsx";
import { MessageLog } from "../components/MessageLog.tsx";
import { PostureControls } from "../components/PostureControls.tsx";
import { SignatureBar } from "../components/SignatureBar.tsx";
import { Button, Card, pct } from "../components/ui.tsx";

export function PlayScreen(props: {
  state: GameState;
  orders: Orders;
  teaching: boolean;
  onOrders: (o: Orders) => void;
  onResolved: (s: GameState) => void;
}) {
  const { state: s } = props;
  // Seegang oder Schaden können die gewählte Fahrstufe verbieten: dann die schnellste erlaubte nehmen.
  const speeds = allowedSpeeds(s.ship, RULES, envOf(s));
  const orders: Orders = speeds.includes(props.orders.speed) ? props.orders : { ...props.orders, speed: speeds[speeds.length - 1] ?? "schleich" };
  const [dest, setDest] = useState<Hex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const paths = useMemo(() => movePaths(s, orders.speed, RULES), [s, orders.speed]);
  const path = dest ? (paths.get(key(dest)) ?? []) : [];
  const planned: Orders = { ...orders, path };
  const end = path.length ? (path[path.length - 1] as Hex) : s.ship.pos;
  const heading = path.length ? bearing(s.ship.pos, end) : s.ship.heading;
  const aspect = orders.refBearing === null ? null : aspectFor(heading, orders.refBearing, RULES);
  const reach = [...paths.values()].map((p) => p[p.length - 1] as Hex);
  const fc = props.teaching ? forecast(s, planned, threshold(s, RULES), RULES) : [];

  const onHex = (h: Hex) => {
    setError(null);
    if (dest && key(dest) === key(h)) setDest(null);
    else if (paths.has(key(h))) setDest(h);
  };
  const go = () => {
    const err = validateOrders(s, planned, RULES);
    if (err) {
      setError(err);
      return;
    }
    const next = resolveTurn(s, planned, RULES);
    setDest(null);
    props.onOrders({ ...orders, path: [], fightFire: false, gunTarget: null, heli: false, jam: false });
    props.onResolved(next);
  };

  return (
    <div className="mx-auto grid grid-cols-1 max-w-6xl gap-3 p-2 pb-24 lg:grid-cols-[minmax(0,480px)_1fr] lg:p-3 lg:pb-3">
      <div className="grid min-w-0 content-start gap-2">
        <div className="overflow-hidden rounded-xl border border-rule">
          <HexMap state={s} reachable={reach} path={path} refBearing={orders.refBearing} onHex={onHex} />
        </div>
        <p className="px-1 text-sm text-ink2" data-testid="zielhinweis">
          {path.length
            ? `Ziel gewählt: ${path.length} Hex, Kurs ${Math.round(heading)}°. Nochmal antippen hebt auf.`
            : "Ziel antippen (hell markierte Felder). Ohne Ziel bleibt das Schiff liegen."}
        </p>
        <Card className="hidden lg:block">
          <MessageLog messages={s.messages} turn={s.turn} />
        </Card>
      </div>
      <div className="grid min-w-0 content-start gap-3">
        <Card className="lg:hidden">
          <MessageLog messages={s.messages} turn={s.turn} />
        </Card>
        <Card title="Signaturleiste">
          <SignatureBar state={s} orders={planned} aspect={aspect} />
        </Card>
        <Card title="Haltung">
          <PostureControls state={s} orders={orders} aspect={aspect} onChange={props.onOrders} />
        </Card>
        {props.teaching && (
          <Card title="Lehrmodus">
            <p className="mb-1 text-xs text-ink2">So wahrscheinlich fände dich ein Sensor am vermuteten Ort am Zielfeld (Schwelle {threshold(s, RULES)}).</p>
            <ul className="grid gap-0.5 text-sm" data-testid="lehrmodus">
              {fc.length === 0 && <li className="text-ink2">Keine Verdachtsmarken in Reichweite.</li>}
              {fc.map((f) => (
                <li key={f.markId} className="flex justify-between gap-2">
                  <span>{f.label}</span>
                  <span className="font-mono">{f.shadowed ? "abgeschattet" : pct(f.prob)}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-siegel bg-siegel-bg px-3 py-2 text-sm">
            {error}
          </p>
        )}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-paper/95 p-2 backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <Button onClick={go} className="w-full text-lg" testId="zug-ausfuehren">
            Zug {s.turn} ausführen{path.length ? "" : " (liegen bleiben)"}
          </Button>
        </div>
      </div>
    </div>
  );
}
