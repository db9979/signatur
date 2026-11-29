// Ablauf: Start → Lagebrief → Ausrüstung → Fahrt → Nachbesprechung; Feldzug: Fahrt → Nachbesprechung → Werft →
// nächste Fahrt. Tagesfahrt, Auszeichnungen und Einführung vom Start aus. Alle Stände bleiben im Browser.
import { useEffect, useMemo, useState } from "react";
import type { CampaignState, EquipKey, GameState, Orders, ShipClass } from "./core.ts";
import { RULES, applyEquipment, berlinDate, campaignGame, dailyConfig, defaultOrders, finishLeg, newCampaign, newDailyGame, newGame } from "./core.ts";
import { configureFeedback, unlockAudio } from "./audio/klang.ts";
import { INTRO_EQUIP, INTRO_SEED, INTRO_STEPS, IntroCoach } from "./components/Einfuehrung.tsx";
import { SettingsSheet } from "./components/Einstellungen.tsx";
import { PlayHeader } from "./components/fahrt/Kopfzeile.tsx";
import type { StartChoice } from "./components/start/FreieFahrt.tsx";
import { AwardsScreen } from "./screens/AwardsScreen.tsx";
import { BriefScreen } from "./screens/BriefScreen.tsx";
import { DebriefScreen } from "./screens/DebriefScreen.tsx";
import { EquipScreen } from "./screens/EquipScreen.tsx";
import { PlayScreen } from "./screens/PlayScreen.tsx";
import { StartScreen } from "./screens/StartScreen.tsx";
import { WerftScreen } from "./screens/WerftScreen.tsx";
import type { Settings } from "./store.ts";
import { applyTheme, discardNotice, loadGame, loadSettings, randomSeed, saveGame, saveSettings } from "./store.ts";
import { isCampaignLeg, loadCampaign, loadDaily, loadResults, recordResult, saveCampaign } from "./ablage.ts";
import { probeRules } from "./probe.ts";
import { useMedia } from "./util/bewegung.ts";

type Screen = "start" | "brief" | "equip" | "play" | "debrief" | "werft" | "feldzug-ausruestung" | "auszeichnungen";

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState | null>(loadGame);
  const [campaign, setCampaign] = useState<CampaignState | null>(loadCampaign);
  const [notice] = useState<string | null>(discardNotice);
  const [screen, setScreen] = useState<Screen>("start");
  const [orders, setOrders] = useState<Orders>(defaultOrders);
  const [menu, setMenu] = useState(false);
  const [intro, setIntro] = useState<number | null>(null);
  const [introSheet, setIntroSheet] = useState(false);
  const [pendingCampaign, setPendingCampaign] = useState<{ seed: string; cls: ShipClass } | null>(null);
  const [resultsVer, setResultsVer] = useState(0);
  const desktop = useMedia("(min-width: 1024px)");
  const today = berlinDate();
  const daily = useMemo(() => dailyConfig(today, RULES), [today]);
  const dailyRecord = useMemo(() => loadDaily()[today] ?? null, [today, resultsVer]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    applyTheme(settings.theme);
    saveSettings(settings);
    configureFeedback(settings);
  }, [settings]);
  useEffect(() => saveGame(game), [game]);
  useEffect(() => saveCampaign(campaign), [campaign]);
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

  const begin = (g: GameState) => {
    setGame(g);
    setOrders(defaultOrders());
    setIntro(null);
    setScreen("brief");
  };
  const start = (o: StartChoice) => begin(newGame(o, probeRules() ?? RULES));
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
  const startLeg = (c: CampaignState) => {
    setCampaign(c);
    begin(campaignGame(c, RULES));
  };
  const resolved = (s: GameState) => {
    setGame(s);
    if (intro !== null && INTRO_STEPS[intro]?.waitTurn) setIntro(intro + 1);
    if (s.status !== "laufend") {
      if (intro !== null) endIntro();
      else {
        recordResult(s);
        setResultsVer((v) => v + 1);
        if (isCampaignLeg(campaign, s) && campaign) setCampaign(finishLeg(campaign, s, RULES));
      }
      setScreen("debrief");
    }
  };
  const [hasWarnings, setHasWarnings] = useState(false);
  useEffect(() => {
    if (intro === null) return;
    const id = requestAnimationFrame(() => setHasWarnings(!!document.querySelector('[data-testid="warnung"]')));
    return () => cancelAnimationFrame(id);
  }, [intro, game]);

  // Gehört die angezeigte Fahrt zum Feldzug (eingetragen oder laufend)?
  const legOf = (g: GameState | null) => !!campaign && !!g && campaign.legs.some((l) => l.seed === g.seed && l.mission === (g.mission ?? "durchbruch"));
  const resumeCampaign = () => {
    if (!campaign) return;
    if (campaign.status === "werft" && game && isCampaignLeg(campaign, game) && game.status === "laufend") setScreen(game.equipped || game.log.length ? "play" : "brief");
    else setScreen("werft");
  };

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
          saved={game}
          notice={notice}
          introSeen={settings.introSeen}
          daily={daily}
          dailyRecord={dailyRecord}
          campaign={campaign}
          onIntro={startIntro}
          onSkipIntro={() => setSettings({ ...settings, introSeen: true })}
          onResume={() => setScreen(game?.status === "laufend" ? (game.equipped || game.log.length ? "play" : "brief") : "debrief")}
          onStart={start}
          onDaily={() => begin(newDailyGame(today, RULES))}
          onCampaignNew={(cls) => {
            setPendingCampaign({ seed: randomSeed(), cls });
            setScreen("feldzug-ausruestung");
          }}
          onCampaignResume={resumeCampaign}
          onCampaignDrop={() => setCampaign(null)}
          onAwards={() => setScreen("auszeichnungen")}
        />
      )}
      {screen === "brief" && game && <BriefScreen state={game} onGo={() => setScreen(game.equipped ? "play" : "equip")} onBack={() => setScreen("start")} />}
      {screen === "equip" && game && (
        <EquipScreen
          cls={game.ship.cls}
          initial={game.ship.equipment}
          onBack={() => setScreen("brief")}
          onGo={(list: EquipKey[]) => {
            setGame(applyEquipment(game, list, RULES));
            setScreen("play");
          }}
        />
      )}
      {screen === "feldzug-ausruestung" && pendingCampaign && (
        <EquipScreen
          cls={pendingCampaign.cls}
          initial={[]}
          note="Diese Ausrüstung bleibt für den ganzen Feldzug; umbauen kann nur die Werft."
          backLabel="Zurück"
          goLabel="Feldzug beginnen"
          onBack={() => setScreen("start")}
          onGo={(list) => {
            startLeg(newCampaign({ seed: pendingCampaign.seed, shipClass: pendingCampaign.cls, equipment: list }, RULES));
            setPendingCampaign(null);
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
          campaign={legOf(game) ? campaign : null}
          resultsVer={resultsVer}
          onNew={() => start({ seed: randomSeed(), difficulty: game.difficulty, shipClass: game.ship.cls, mission: game.mission ?? "durchbruch", theater: game.theater ?? "sund" })}
          onReplay={() => start({ seed: game.seed, difficulty: game.difficulty, shipClass: game.ship.cls, mission: game.mission ?? "durchbruch", theater: game.theater ?? "sund" })}
          onYard={() => setScreen("werft")}
          onHome={() => setScreen("start")}
        />
      )}
      {screen === "werft" && campaign && (
        <WerftScreen
          campaign={campaign}
          onChange={setCampaign}
          onNext={startLeg}
          onNew={() => {
            setCampaign(null);
            setScreen("start");
          }}
          onHome={() => setScreen("start")}
        />
      )}
      {screen === "auszeichnungen" && <AwardsScreen results={loadResults()} onBack={() => setScreen("start")} />}

      <SettingsSheet
        open={menu}
        settings={settings}
        onSettings={setSettings}
        onClose={() => setMenu(false)}
        onIntro={startIntro}
        onAbort={
          game && game.status === "laufend"
            ? () => {
                setGame(null);
                setIntro(null);
                setScreen("start");
                setMenu(false);
              }
            : null
        }
      />
    </div>
  );
}
