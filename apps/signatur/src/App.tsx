// Ablauf: Start → Lagebrief → Fahrt → Nachbesprechung. Spielstand bleibt im Browser.
import { useEffect, useState } from "react";
import type { EquipKey, GameState, Orders } from "./core.ts";
import { RULES, WEATHER_NAMES, applyEquipment, defaultOrders, newGame } from "./core.ts";
import { Button, Chip, Segmented, Sheet } from "./components/ui.tsx";
import { BriefScreen } from "./screens/BriefScreen.tsx";
import { DebriefScreen } from "./screens/DebriefScreen.tsx";
import { EquipScreen } from "./screens/EquipScreen.tsx";
import { PlayScreen } from "./screens/PlayScreen.tsx";
import { StartScreen } from "./screens/StartScreen.tsx";
import type { Settings, Theme } from "./store.ts";
import { applyTheme, loadGame, loadSettings, randomSeed, saveGame, saveSettings } from "./store.ts";

type Screen = "start" | "brief" | "equip" | "play" | "debrief";

declare const __APP_VERSION__: string;

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState | null>(loadGame);
  const [screen, setScreen] = useState<Screen>("start");
  const [orders, setOrders] = useState<Orders>(defaultOrders);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    applyTheme(settings.theme);
    saveSettings(settings);
  }, [settings]);
  useEffect(() => {
    saveGame(game);
  }, [game]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const start = (o: { seed: string; difficulty: GameState["difficulty"]; shipClass: GameState["ship"]["cls"] }) => {
    setGame(newGame(o, RULES));
    setOrders(defaultOrders());
    setScreen("brief");
  };
  const resolved = (s: GameState) => {
    setGame(s);
    if (s.status !== "laufend") setScreen("debrief");
  };
  const ship = game?.ship;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-head px-3 py-2 text-head-ink">
        <button type="button" className="font-serif text-xl font-bold tracking-tight" onClick={() => setScreen("start")}>
          Signatur
        </button>
        {screen === "play" && game && ship && (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-0.5 text-sm" data-testid="kopf">
            <span className="font-mono">
              Zug {game.turn}/{RULES.turns}
            </span>
            <span className="flex items-center gap-1" aria-label={`Rumpf ${ship.hull} von ${ship.hullMax}`}>
              Rumpf
              <span className="flex gap-0.5">
                {Array.from({ length: ship.hullMax }, (_, i) => (
                  <span key={i} className={`h-3 w-1.5 rounded-sm ${i < ship.hull ? "bg-head-ink" : "bg-head-muted/30"}`} />
                ))}
              </span>
            </span>
            <span className="text-head-muted" data-testid="umwelt">
              {game.night ? "Nacht" : "Tag"}
              {game.weather !== "klar" ? ` · ${WEATHER_NAMES[game.weather]}` : ""}
            </span>
            {ship.fire && <span className="font-semibold text-[#ffab96]">Feuer!</span>}
            <span className="font-mono text-head-muted" title="Flugabwehr-FK · Täuschkörper">
              FK {ship.flaFk} · TK {ship.decoys}
            </span>
          </div>
        )}
        <button type="button" aria-label="Einstellungen" onClick={() => setMenu(true)} className="ml-auto min-h-11 min-w-11 rounded-lg text-xl" data-testid="menue">
          ☰
        </button>
      </header>

      {screen === "start" && (
        <StartScreen
          hasSaved={!!game}
          onResume={() => setScreen(game?.status === "laufend" ? (game.log.length ? "play" : "brief") : "debrief")}
          onStart={start}
        />
      )}
      {screen === "brief" && game && <BriefScreen state={game} onGo={() => setScreen("equip")} onBack={() => setScreen("start")} />}
      {screen === "equip" && game && (
        <EquipScreen
          state={game}
          onBack={() => setScreen("brief")}
          onGo={(list: EquipKey[]) => {
            setGame(applyEquipment(game, list, RULES));
            setScreen("play");
          }}
        />
      )}
      {screen === "play" && game && (
        <PlayScreen state={game} orders={orders} teaching={settings.teaching} onOrders={setOrders} onResolved={resolved} />
      )}
      {screen === "debrief" && game && (
        <DebriefScreen
          state={game}
          onNew={() => start({ seed: randomSeed(), difficulty: game.difficulty, shipClass: game.ship.cls })}
          onReplay={() => start({ seed: game.seed, difficulty: game.difficulty, shipClass: game.ship.cls })}
        />
      )}

      <Sheet open={menu} title="Einstellungen" onClose={() => setMenu(false)}>
        <div className="grid gap-3">
          <Chip
            on={settings.teaching}
            label="Lehrmodus"
            hint="zeigt vor jedem Zug, wie wahrscheinlich vermutete Sensoren dich fänden"
            onClick={() => setSettings({ ...settings, teaching: !settings.teaching })}
            testId="lehrmodus-schalter"
          />
          <Segmented<Theme>
            label="Erscheinungsbild"
            value={settings.theme}
            onChange={(theme) => setSettings({ ...settings, theme })}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Hell" },
              { value: "dark", label: "Dunkel" },
            ]}
          />
          <details className="rounded-lg border border-rule bg-card p-2 text-sm">
            <summary className="cursor-pointer font-semibold">Kurzanleitung</summary>
            <ul className="mt-2 grid list-disc gap-1 pl-5">
              <li>Ziel: den Ausgang im Norden in {RULES.turns} Zügen erreichen.</li>
              <li>Jeder Sensor würfelt: 2W6 + deine Signatur − Entfernung. Erreicht er die Schwelle, hat er dich.</li>
              <li>Der Gegner führt eine Kette: Erfassen → Verfolgen → Melden → Zuweisen → Wirkung. Jede Stufe lässt sich brechen.</li>
              <li>Schnell ist laut, Radar an ist sichtbar, Radar aus macht die Warnzeit kurz.</li>
              <li>Land zwischen dir und einem Sensor schirmt ab. Bug oder Heck zum Radar macht dich kleiner.</li>
              <li>Haken schlagen: nach einer Meldung mindestens 2 Hex mit ≥ 120° Kursänderung – die Meldung ist wertlos.</li>
              <li>Feuerleitradar geortet? Still und Kurs ändern bricht die Feuerlösung.</li>
              <li>Äußerste Fahrt geht nur im Tiefwasser, bei hohem Seegang gar nicht.</li>
              <li>Vor dem Auslaufen 10 Punkte Ausrüstung verteilen. Der Lagebrief kann Fehler enthalten (Normal 1, Schwer 2).</li>
              <li>Schnellboot oder Fischer gesichtet und höchstens 3 Hex entfernt? Das Bordgeschütz schaltet sie aus – das Mündungsfeuer verrät dich.</li>
              <li>Minen liegen verdeckt im Flachwasser: Magnetik oder Akustik lösen sie aus.</li>
            </ul>
          </details>
          {game && game.status === "laufend" && (
            <Button
              kind="danger"
              onClick={() => {
                setGame(null);
                setScreen("start");
                setMenu(false);
              }}
            >
              Fahrt abbrechen
            </Button>
          )}
          <p className="text-xs text-ink2">Signatur {__APP_VERSION__} · läuft offline · Spielstand nur in diesem Browser</p>
        </div>
      </Sheet>
    </div>
  );
}
