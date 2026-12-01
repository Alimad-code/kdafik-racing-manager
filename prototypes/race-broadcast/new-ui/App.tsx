import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Play,
  Pause,
  RotateCcw,
  Radio,
  Timer,
  Flag,
  Car,
  WifiOff,
  Trophy,
  ArrowUpDown,
  CircleDot,
} from "lucide-react";
import { PageSurface } from "@/shared/ui/PageSurface";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Button } from "@/shared/ui/Button";
import { DemoHeader } from "./DemoHeader";
import { cn } from "@/shared/lib/utils";
import { createDemo, scenes, type Scene } from "./demo-model";
import { LiveLeaderboard } from "./LiveLeaderboard";
import { LiveRaceMap } from "./LiveRaceMap";
import { BroadcastChannel } from "./BroadcastChannel";
import { PitCounter } from "./PitCounter";
import { StartNotification } from "./StartNotification";
import { BridgePanel } from "./BridgePanel";
import { CAN_OVERTAKE } from "./track-geometry";

const sceneIcons = {
  start: CircleDot,
  fastest: Timer,
  leader: Trophy,
  positions: ArrowUpDown,
  radio: Radio,
  pit: Car,
  yellow: Flag,
  green: Flag,
  final: Flag,
  finish: Flag,
  offline: WifiOff,
};
export function App() {
  const engine = useMemo(() => createDemo(), []);
  const state = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const [mode, setMode] = useState("interval");
  const [presentation, setPresentation] = useState(false);
  const [hoveredDriver, setHoveredDriver] = useState<string | null>(null);
  const [towerWidth, setTowerWidth] = useState(290);
  useEffect(() => engine.start(), [engine]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.code === "Space" &&
        !e.repeat &&
        !(e.target as HTMLElement).closest("button,select,input")
      ) {
        e.preventDefault();
        engine.togglePause();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [engine]);
  const entries = state.order.map(
    (id) => state.drivers.find((d) => d.driverId === id)!,
  );
  return (
    <div className={cn("demo-app", presentation && "presentation")}>
      <DemoHeader
        presentation={presentation}
        onPresentation={() => setPresentation(!presentation)}
      />
      <main className="demo-main">
        <PageSurface className="demo-page">
          <PageHeader title="Гран-при Италии" />
          <section
            className="race-panel demo-race"
            style={{ "--tower-width": `${towerWidth}px` } as CSSProperties}
            aria-label="Трансляция демонстрационной гонки"
          >
            <LiveLeaderboard
              entries={entries}
              lap={state.lap}
              progress={state.raceProgress}
              mode={mode}
              onMode={setMode}
              onHover={setHoveredDriver}
              onWidth={setTowerWidth}
            />
            <div className="race-center">
              <div className="map-and-events">
                <LiveRaceMap
                  engine={engine}
                  state={state}
                  hoveredDriver={hoveredDriver}
                />
                <div className="flag-drawer" aria-hidden={!state.flag?.opened}>
                  <div
                    className="flag-bar font-mono"
                    data-open={state.flag?.opened ?? false}
                    data-tone={state.flag?.tone ?? "yellow"}
                    role="status"
                  >
                    {state.flag?.tone === "green"
                      ? "ЗЕЛЁНЫЙ ФЛАГ"
                      : "ЖЁЛТЫЙ ФЛАГ"}
                  </div>
                </div>
                {state.offline && (
                  <div className="offline-screen">
                    <WifiOff className="size-7 text-warning" />
                    <strong>Обновления приостановлены</strong>
                    <Button variant="secondary" onClick={engine.reconnect}>
                      Восстановить эфир
                    </Button>
                  </div>
                )}
              </div>
              <div className="lower-deck">
                <div className="channel-slot" data-channel>
                  <BroadcastChannel state={state} />
                </div>
                <div className="pit-slot">
                  <PitCounter state={state} />
                </div>
                <StartNotification state={state} />
              </div>
            </div>
            <BridgePanel engine={engine} state={state} />
          </section>
        </PageSurface>
        <section
          className="demo-console border border-line bg-card font-mono"
          aria-label="Управление демонстрацией"
        >
          <div className="console-playback">
            <Button
              id="play-pause"
              variant="secondary"
              onClick={engine.togglePause}
              aria-label={state.playing ? "Пауза" : "Продолжить"}
            >
              {state.playing ? (
                <Pause className="size-4" />
              ) : (
                <Play className="size-4" />
              )}
            </Button>
            <Button
              variant="secondary"
              onClick={() => engine.reset()}
              aria-label="Повторить"
            >
              <RotateCcw className="size-4" />
            </Button>
            <Button
              id="auto-mode"
              variant={state.auto ? "primary" : "secondary"}
              onClick={engine.toggleAuto}
              aria-pressed={state.auto}
              className="ml-auto"
            >
              Автопоказ
            </Button>
          </div>
          <div className="scenario-buttons">
            {scenes.map(([key, title]) => {
              const Icon = sceneIcons[key];
              return (
                <Button
                  key={key}
                  data-scene={key}
                  variant={state.scene === key ? "primary" : "secondary"}
                  className="gap-2"
                  disabled={
                    (key === "positions" || key === "leader") &&
                    (!CAN_OVERTAKE || state.phase === "yellow")
                  }
                  onClick={() => engine.scene(key as Scene, true)}
                >
                  <Icon className="size-3.5" />
                  {title}
                </Button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
