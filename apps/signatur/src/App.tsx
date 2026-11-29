// Ablauf: Start → Lagebrief → Ausrüstung → Fahrt → Nachbesprechung. Spielstand bleibt im Browser.
// Einführung: geführte erste Fahrt direkt in die Fahrt (fester Startwert, feste Ausrüstung).
import { useEffect, useState } from "react";
import type { EquipKey, GameState, Orders } from "./core.ts";
import { RULES, applyEquipment, defaultOrders, newGame } from "./core.ts";
import { canVibrate, configureFeedback, cue, unlockAudio } from "./audio/klang.ts";
import { Button, Chip, Segmented, Sheet } from "./components/ui.tsx";
import { INTRO_EQUIP, INTRO_SEED, INTRO_STEPS, IntroCoach } from "./components/Einfuehrung.tsx";
import { PlayHeader } from "./components/fahrt/Kopfzeile.tsx";
import { Guide } from "./components/Kurzanleitung.tsx";
import { BriefScreen } from "./screens/BriefScreen.tsx";
import { DebriefScreen } from "./screens/DebriefScreen.tsx";
import { EquipScreen } from "./screens/EquipScreen.tsx";
import { PlayScreen } from "./screens/PlayScreen.tsx";
import { StartScreen } from "./screens/StartScreen.tsx";
import type { Settings, Theme } from "./store.ts";
import { applyTheme, loadGame, loadSettings, randomSeed, saveGame, saveSettings } from "./store.ts";
import { probeRules } from "./probe.ts";
import { useMedia } from "./util/bewegung.ts";

type Screen = "start" | "brief" | "equip" | "play" | "debrief";

declare const __APP_VERSION__: string;

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState | null>(loadGame);
  const [screen, setScreen] = useState<Screen>("start");
  const [orders, setOrders] = useState<Orders>(defaultOrders);
  const [menu, setMenu] = useState(false);
  const [intro, setIntro] = useState<number | null>(null);
  const [introSheet, setIntroSheet] = useState(false);
  const desktop = useMedia("(min-width: 1024px)");

  useEffect(() => {
    applyTheme(settings.theme);
    saveSettings(settings);
    configureFeedback(settings);
  }, [settings]);
  useEffect(() => {
    saveGame(game);
  }, [game]);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);
  // Töne erst nach der ersten Berührung
  useEffect(() => {
    const on = () => unlockAudio();
    window.addEventListener("pointerdown", on);
    window.addEventListener("keydown", on);
    return () => {
      window.removeEventListener("pointerdown", on);
      window.removeEventListener("keydown", on);
    };
  }, []);
  // Einführung: Blatt je Schritt öffnen oder schließen
  useEffect(() => {
    if (intro !== null) setIntroSheet(INTRO_STEPS[intro]?.sheet ?? false);
  }, [intro]);

  const start = (o: { seed: string; difficulty: GameState["difficulty"]; shipClass: GameState["ship"]["cls"] }) => {
    setGame(newGame(o, probeRules() ?? RULES));
    setOrders(defaultOrders());
    setIntro(null);
    setScreen("brief");
  };
  const startIntro = () => {
    const g = newGame({ seed: INTRO_SEED, difficulty: "leicht", shipClass: "korvette" }, RULES);
    setGame(applyEquipment(g, INTRO_EQUIP, RULES));
    setOrders(defaultOrders());
    setMenu(false);
    setIntro(0);
    setScreen("play");
  };
  const endIntro = () => {
    setIntro(null);
    setIntroSheet(false);
    setSettings((st) => ({ ...st, introSeen: true }));
  };
  const resolved = (s: GameState) => {
    setGame(s);
    if (intro !== null && INTRO_STEPS[intro]?.waitTurn) setIntro(intro + 1);
    if (s.status !== "laufend") {
      if (intro !== null) endIntro();
      setScreen("debrief");
    }
  };
  const [hasWarnings, setHasWarnings] = useState(false);
  useEffect(() => {
    if (intro === null) return;
    const id = requestAnimationFrame(() => setHasWarnings(!!document.querySelector('[data-testid="warnung"]')));
    return () => cancelAnimationFrame(id);
  }, [intro, game]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 flex items-center gap-3 bg-head px-3 py-2 text-head-ink">
        <button type="button" className="font-serif text-xl font-bold tracking-tight" onClick={() => setScreen("start")}>
          Signatur
        </button>
        {screen === "play" && game && <PlayHeader game={game} />}
        <button type="button" aria-label="Einstellungen" onClick={() => setMenu(true)} className="ml-auto min-h-11 min-w-11 rounded-lg text-xl" data-testid="menue">
          ☰
        </button>
      </header>

      {screen === "start" && (
        <StartScreen
          hasSaved={!!game}
          introSeen={settings.introSeen}
          onIntro={startIntro}
          onSkipIntro={() => setSettings({ ...settings, introSeen: true })}
          onResume={() => setScreen(game?.status === "laufend" ? (game.equipped || game.log.length ? "play" : "brief") : "debrief")}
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
        <PlayScreen
          state={game}
          orders={orders}
          teaching={settings.teaching}
          onOrders={setOrders}
          onResolved={resolved}
          sheetOpen={intro !== null ? introSheet : undefined}
          onSheet={intro !== null ? setIntroSheet : undefined}
        />
      )}
      {screen === "play" && intro !== null && (
        <IntroCoach step={intro} desktop={desktop} hasWarnings={hasWarnings} onNext={() => (intro + 1 < INTRO_STEPS.length ? setIntro(intro + 1) : endIntro())} onSkip={endIntro} />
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
            hint="zeigt die Risiko-Vorschau zusätzlich in Prozent"
            onClick={() => setSettings({ ...settings, teaching: !settings.teaching })}
            testId="lehrmodus-schalter"
          />
          <div className="grid grid-cols-2 gap-2">
            <Chip
              on={settings.sound}
              label="Ton"
              hint="Sonar, Warnung, Anflug, Treffer"
              onClick={() => {
                const sound = !settings.sound;
                setSettings({ ...settings, sound });
                configureFeedback({ ...settings, sound });
                if (sound) {
                  unlockAudio();
                  cue("ping");
                }
              }}
              testId="ton-schalter"
            />
            <Chip
              on={settings.vibration && canVibrate()}
              label="Vibration"
              hint={canVibrate() ? "Warnung, Anflug, Treffer" : "kann dieses Gerät nicht"}
              disabled={!canVibrate()}
              onClick={() => setSettings({ ...settings, vibration: !settings.vibration })}
              testId="vibration-schalter"
            />
          </div>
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
          <Button kind="ghost" onClick={startIntro} testId="einfuehrung-starten">
            Einführung starten (geführte erste Fahrt)
          </Button>
          <Guide />
          {game && game.status === "laufend" && (
            <Button
              kind="danger"
              onClick={() => {
                setGame(null);
                setIntro(null);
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
