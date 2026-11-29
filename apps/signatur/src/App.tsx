// Ablauf: Start → Lagebrief → Ausrüstung → Fahrt → Nachbesprechung; Feldzug: Fahrt → Nachbesprechung → Werft →
// nächste Fahrt. Tagesfahrt, Auszeichnungen und Einführung vom Start aus. Alle Stände bleiben im Browser.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CampaignState, EquipKey, GameState, Orders, ShipClass } from "./core.ts";
import { RULES, applyEquipment, berlinDate, campaignGame, dailyConfig, defaultOrders, finishLeg, newCampaign, newDailyGame, newGame } from "./core.ts";
import { configureFeedback, setScene, unlockAudio } from "./audio/klang.ts";
import { INTRO_EQUIP, INTRO_SEED, INTRO_STEPS, IntroCoach } from "./components/Einfuehrung.tsx";
import { Menu, type MenuTarget } from "./components/Menue.tsx";
import { Confirm } from "./components/ui.tsx";
import { hintsOn, toggleHints } from "./components/fahrt/Hinweise.ts";
import { openShortcutHelp } from "./components/fahrt/Kuerzel.tsx";
import { LaufbahnSeite } from "./components/laufbahn/LaufbahnSeite.tsx";
import { loadLaufbahn, saveLaufbahn } from "./laufbahn.ts";
import { useScreenHistory } from "./navigation.ts";
import type { RideSuggestion } from "./core.ts";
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
import { applyLook, discardNotice, loadGame, loadSettings, randomSeed, saveGame, saveSettings } from "./store.ts";
import { isCampaignLeg, loadCampaign, loadDaily, loadResults, recordResult, saveCampaign } from "./ablage.ts";
import { probeRules } from "./probe.ts";
import { useMedia } from "./util/bewegung.ts";
import { useKonto } from "./konto/useKonto.ts";
import { submittable } from "./konto/einreichen.ts";
import { tagesTokenVergessen, useTagesToken } from "./konto/tagesToken.ts";
import { SubmitCard } from "./components/konto/Einreichen.tsx";
import { KontoScreen, type MailLinkInfo } from "./screens/KontoScreen.tsx";
import { BestenlisteScreen } from "./screens/BestenlisteScreen.tsx";
import { FahrtAnsicht } from "./screens/FahrtAnsicht.tsx";
import { AdminScreen } from "./screens/AdminScreen.tsx";
import { Abgleich } from "./components/konto/Abgleich.tsx";
import { requestSync } from "./konto/abgleichDienst.ts";
import { SpieldatenHinweis } from "./components/Spieldaten.tsx";
import { erfasseAbbruch, erfasseFahrt } from "./spieldaten.ts";
import { PartienScreen, type PartienZiel } from "./screens/PartienScreen.tsx";

type Screen = "partien" | "laufbahn" | "start" | "brief" | "equip" | "play" | "debrief" | "werft" | "feldzug-ausruestung" | "auszeichnungen" | "konto" | "bestenliste" | "fahrt-ansicht" | "admin";

/** Einstieg über einen Link aus einer Mail (/bestaetigen?t=…, /passwort-neu?t=…, /bestenliste, /anmelden). */
function entryFromUrl(): { screen: Screen; link: MailLinkInfo; partie?: PartienZiel } {
  if (typeof location === "undefined") return { screen: "start", link: null };
  const path = location.pathname.replace(/\/+$/, "");
  const t = new URLSearchParams(location.search).get("t");
  let r: { screen: Screen; link: MailLinkInfo; partie?: PartienZiel } = { screen: "start", link: null };
  // 0.7.0: Partien aus Mail und Push (/partie/12, /einladung/K7Q2PX, /partien)
  const pm = /^\/partie\/(\d{1,9})$/.exec(path);
  const em = /^\/einladung\/([A-Za-z0-9]{6})$/.exec(path);
  if (pm) r = { screen: "partien", link: null, partie: { art: "partie", id: Number(pm[1]) } };
  else if (em) r = { screen: "partien", link: null, partie: { art: "einladung", code: (em[1] as string).toUpperCase() } };
  else if (path === "/partien") r = { screen: "partien", link: null, partie: { art: "liste" } };
  if ((path === "/bestaetigen" || path === "/passwort-neu") && t) r = { screen: "konto", link: { kind: path.slice(1) as "bestaetigen" | "passwort-neu", token: t } };
  else if (path === "/bestenliste") r = { screen: "bestenliste", link: null };
  else if (path === "/anmelden" || path === "/konto") r = { screen: "konto", link: null };
  if (path && path !== "/" && path !== "/index.html") history.replaceState(null, "", "/");
  // Neuladen führt in die laufende Fahrt
  if (r.screen === "start" && !r.link && !r.partie) {
    const g = loadGame();
    if (g && g.status === "laufend" && !g.intro) r = { screen: g.equipped || g.log.length ? "play" : "brief", link: null };
  }
  return r;
}
const ENTRY = entryFromUrl();

const TITLES: Record<Screen, string> = {
  start: "Start",
  partien: "Partien",
  laufbahn: "Laufbahn",
  brief: "Lagebrief",
  equip: "Ausrüstung",
  play: "Fahrt",
  debrief: "Nachbesprechung",
  werft: "Werft",
  "feldzug-ausruestung": "Ausrüstung für den Feldzug",
  auszeichnungen: "Auszeichnungen",
  konto: "Konto",
  bestenliste: "Bestenliste",
  "fahrt-ansicht": "Fahrt ansehen",
  admin: "Admin-Bereich",
};
const titleOf = (s: Screen) => TITLES[s];

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [game, setGame] = useState<GameState | null>(loadGame);
  const [campaign, setCampaign] = useState<CampaignState | null>(loadCampaign);
  const [notice] = useState<string | null>(discardNotice);
  const [screen, setScreen] = useState<Screen>(ENTRY.screen);
  const konto = useKonto();
  useTagesToken(game, !!konto.user);
  const [mailLink, setMailLink] = useState<MailLinkInfo>(ENTRY.link);
  const [viewRun, setViewRun] = useState<{ id: number; back: Screen } | null>(null);
  const [partieZiel, setPartieZiel] = useState<PartienZiel>(ENTRY.partie ?? { art: "liste" });
  const [orders, setOrders] = useState<Orders>(defaultOrders);
  const [menu, setMenu] = useState(false);
  const [intro, setIntro] = useState<number | null>(null);
  const [introSheet, setIntroSheet] = useState(false);
  const [pendingCampaign, setPendingCampaign] = useState<{ seed: string; cls: ShipClass } | null>(null);
  const [resultsVer, setResultsVer] = useState(0);
  const [lb, setLb] = useState(loadLaufbahn);
  const [replaceAsk, setReplaceAsk] = useState<GameState | null>(null); // neue Fahrt über laufender Fahrt
  const [leaveAsk, setLeaveAsk] = useState<Screen | null>(null); // Fahrt verlassen (Zurück, Logo)
  const desktop = useMedia("(min-width: 1024px)");
  const finger = useMedia("(pointer: coarse)");
  const setAlles = (b: boolean) => {
    const n = { ...lb, allesFreischalten: b };
    saveLaufbahn(n);
    setLb(n);
  };
  const today = berlinDate();
  const daily = useMemo(() => dailyConfig(today, RULES), [today]);
  const dailyRecord = useMemo(() => loadDaily()[today] ?? null, [today, resultsVer]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    applyLook(settings);
    saveSettings(settings);
    configureFeedback(settings);
  }, [settings]);
  // Klangkulisse nur in der Fahrt (PlayScreen setzt die Szene)
  useEffect(() => {
    if (screen !== "play") setScene(null);
  }, [screen]);
  useEffect(() => saveGame(game), [game]);
  useEffect(() => saveCampaign(campaign), [campaign]);
  // Bildschirmwechsel: nach oben, Fokus auf die Überschrift (Bildschirmleser, Tastatur)
  const firstScreen = useRef(true);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    const id = requestAnimationFrame(() => {
      const h = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main");
      if (!h) return;
      if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [screen]);
  // Zurück-Taste: in der laufenden Fahrt erst nachfragen
  const running = !!game && game.status === "laufend" && intro === null;
  useScreenHistory<Screen>(
    screen,
    setScreen,
    useCallback(
      (from: Screen) => {
        if (from === "play" && running) {
          setLeaveAsk("start"); // Zurück aus der Fahrt führt zum Start („Fahrt bleibt gespeichert“)
          return false;
        }
        return true;
      },
      [running],
    ),
    titleOf,
  );
  const leave = (to: Screen) => (screen === "play" && running ? setLeaveAsk(to) : setScreen(to));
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

  // Neue Fahrt über einer laufenden: erst nachfragen
  const begin = (g: GameState) => {
    if (game && game.status === "laufend" && intro === null && !game.intro && !(game.seed === g.seed && isCampaignLeg(campaign, game) && isCampaignLeg(campaign, g))) setReplaceAsk(g);
    else doBegin(g);
  };
  const doBegin = (g: GameState) => {
    if (intro === null) erfasseAbbruch(game, isCampaignLeg(campaign, game)); // laufende Fahrt wird ersetzt
    if (g.daily) tagesTokenVergessen(g.daily); // neuer Versuch: eigenes Start-Token beim Auslaufen
    setGame(g);
    setOrders(defaultOrders());
    setIntro(null);
    setScreen("brief");
  };
  const start = (o: StartChoice) => begin(newGame({ ...o, ereignisse: true }, probeRules() ?? RULES));
  const startSuggestion = (r: RideSuggestion) => {
    if (r.art === "tagesfahrt") return begin(newDailyGame(today, RULES));
    start({ seed: randomSeed(), difficulty: r.difficulty, shipClass: r.shipClass, theater: r.theater, mission: r.mission, mode: r.mode === "schnell" ? "schnell" : undefined });
  };
  const startIntro = () => {
    const g = newGame({ seed: INTRO_SEED, difficulty: "leicht", shipClass: "korvette", intro: true }, RULES);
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
      if (intro !== null) {
        recordResult(s); // Einführung zählt als erste Fahrt der Laufbahn (keine Auszeichnungen)
        setResultsVer((v) => v + 1);
        endIntro();
      }
      else {
        recordResult(s);
        erfasseFahrt(s, isCampaignLeg(campaign, s));
        requestSync();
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
      <a href={screen === "play" ? "#befehle" : "#inhalt"} className="sg-sprung rounded-lg bg-accent px-3 py-2 font-semibold text-on-accent" data-testid="sprunglink">
        {screen === "play" ? "Zu den Befehlen springen" : "Zum Inhalt springen"}
      </a>
      <header className="sticky top-0 z-30 flex items-center gap-2 bg-head px-2 py-1.5 text-head-ink">
        <button type="button" className="min-h-11 min-w-11 rounded-lg px-1 font-serif text-xl font-bold tracking-tight" onClick={() => leave("start")} aria-label="Signatur – zum Start" data-testid="logo">
          Signatur
        </button>
        {screen === "play" && game && <PlayHeader game={game} />}
        <button type="button" aria-label="Menü" aria-haspopup="dialog" aria-expanded={menu} onClick={() => setMenu(true)} className="ml-auto min-h-11 min-w-11 shrink-0 rounded-lg text-xl" data-testid="menue">
          ☰
        </button>
      </header>

      <SpieldatenHinweis show={screen === "start"} />
      <Abgleich
        user={konto.user?.id ?? null}
        onApplied={() => {
          const g = loadGame();
          if (!g && ["brief", "equip", "play", "debrief"].includes(screen)) setScreen("start");
          setGame(g);
          const c = loadCampaign();
          if (!c && screen === "werft") setScreen("start");
          setCampaign(c);
          setSettings(loadSettings());
          setLb(loadLaufbahn());
          setResultsVer((v) => v + 1);
        }}
      />
      <main id="inhalt" tabIndex={-1} className="outline-none">
      {screen === "start" && (
        <StartScreen
          laufbahn={{ alles: lb.allesFreischalten, resultsVer, onStart: startSuggestion, onOpen: () => setScreen("laufbahn") }}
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
          account={konto.user ? konto.user.name : null}
          onKonto={() => setScreen("konto")}
          onBoard={() => setScreen("bestenliste")}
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
          backLabel="Start"
          goLabel="Feldzug beginnen"
          onBack={() => setScreen("start")}
          onGo={(list) => {
            startLeg(newCampaign({ seed: pendingCampaign.seed, shipClass: pendingCampaign.cls, equipment: list, ereignisse: true }, RULES));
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
        <IntroCoach step={intro} orders={orders} desktop={desktop} hasWarnings={hasWarnings} onNext={() => (intro + 1 < INTRO_STEPS.length ? setIntro(intro + 1) : endIntro())} onSkip={endIntro} />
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
          extra={
            intro === null && submittable(game, legOf(game))
              ? (bar) => <SubmitCard key={`${game.seed}-${game.log.length}`} bar={bar} game={game} loggedIn={!!konto.user} onLogin={() => setScreen("konto")} onBoard={() => setScreen("bestenliste")} />
              : undefined
          }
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
      {screen === "konto" && (
        <KontoScreen
          konto={konto}
          link={mailLink}
          onLinkDone={() => {
            setMailLink(null);
            void konto.refresh();
          }}
          onBack={() => setScreen("start")}
          onBoard={() => setScreen("bestenliste")}
          onAdmin={() => setScreen("admin")}
        />
      )}
      {screen === "bestenliste" && (
        <BestenlisteScreen loggedIn={!!konto.user} offline={konto.offline} onLogin={() => setScreen("konto")} onBack={() => setScreen("start")} onView={(id) => (setViewRun({ id, back: "bestenliste" }), setScreen("fahrt-ansicht"))} />
      )}
      {screen === "fahrt-ansicht" && viewRun && <FahrtAnsicht runId={viewRun.id} backLabel={viewRun.back === "admin" ? "Admin-Bereich" : "Bestenliste"} onBack={() => setScreen(viewRun.back)} />}
      {screen === "admin" && konto.user?.role === "admin" && <AdminScreen onBack={() => setScreen("konto")} onView={(id) => (setViewRun({ id, back: "admin" }), setScreen("fahrt-ansicht"))} />}

      {screen === "partien" && (
        <PartienScreen
          loggedIn={!!konto.user}
          teaching={settings.teaching}
          initial={partieZiel}
          onBack={() => setScreen("start")}
          onLogin={() => setScreen("konto")}
        />
      )}
      {screen === "laufbahn" && (
        <LaufbahnSeite onBack={() => setScreen("start")} allesFreischalten={lb.allesFreischalten} onAllesFreischalten={setAlles} resultsVer={resultsVer} />
      )}
      </main>

      <Menu
        open={menu}
        onClose={() => setMenu(false)}
        screen={screen}
        account={konto.user ? konto.user.name : null}
        settings={settings}
        onSettings={setSettings}
        laufbahn={{ alles: lb.allesFreischalten, onAlles: setAlles }}
        onNavigate={(t: MenuTarget) => {
          if (t === "partien") setPartieZiel({ art: "liste" });
          leave(t);
        }}
        onIntro={startIntro}
        onKeys={screen === "play" && !finger ? openShortcutHelp : null}
        onHints={screen === "play" ? toggleHints : null}
        hintsOn={menu && hintsOn()}
        onAbort={
          game && game.status === "laufend"
            ? () => {
                if (intro === null) erfasseAbbruch(game, isCampaignLeg(campaign, game));
                setGame(null);
                setIntro(null);
                setScreen("start");
              }
            : null
        }
      />
      <Confirm
        open={!!replaceAsk}
        title="Laufende Fahrt ersetzen?"
        text="Du hast noch eine Fahrt offen. Startest du eine neue, wird sie verworfen und zählt als abgebrochen."
        yes="Neue Fahrt starten"
        no="Behalten"
        danger
        onNo={() => setReplaceAsk(null)}
        onYes={() => {
          const g = replaceAsk;
          setReplaceAsk(null);
          if (g) doBegin(g);
        }}
      />
      <Confirm
        open={!!leaveAsk}
        title={leaveAsk === "start" ? "Zum Start?" : "Fahrt verlassen?"}
        text="Die Fahrt bleibt gespeichert – du kannst sie auf dem Start jederzeit fortsetzen."
        yes={leaveAsk === "start" ? "Zum Start" : "Verlassen"}
        no="Weiterfahren"
        onNo={() => setLeaveAsk(null)}
        onYes={() => {
          const to = leaveAsk;
          setLeaveAsk(null);
          if (to) setScreen(to);
        }}
      />
    </div>
  );
}
