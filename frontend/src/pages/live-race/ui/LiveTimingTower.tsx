import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Timer, Triangle } from "lucide-react";
import { KdafikLogo, TeamIcon } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { resolveLiveDriverName } from "../model/liveDriverName";
import { formatLiveGap, formatLiveLapTime } from "../model/liveTiming";
import type { LeaderboardEntry } from "../model/useLiveRace";
import { LiveTireIndicator } from "./LiveTireIndicator";

type TimingMode = "interval" | "leader" | "last";
type Direction = "up" | "down";

function timingValue(entry: LeaderboardEntry, mode: TimingMode) {
  if (entry.status === "GRID") return "На старте";
  if (entry.status === "IN_PITS") return "В питах";
  if (entry.status === "DNF") return "Выбыл";
  if (entry.status === "FINISHED") return "Финиш";
  if (mode === "last") return formatLiveLapTime(entry.lastLapTimeMs ?? undefined);
  if (entry.position === 1) return "Лидер";
  return formatLiveGap(mode === "leader" ? entry.gapToLeaderMs : entry.gapToAheadMs);
}

export function LiveTimingTower({
  entries,
  lap,
  totalLaps,
  progress,
  playerDriverIds,
  onHover,
  onWidth
}: {
  entries: LeaderboardEntry[];
  lap: number;
  totalLaps: number;
  progress: number;
  playerDriverIds: string[];
  onHover: (id: string | null) => void;
  onWidth: (width: number) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const nameMeasure = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; top: number } | null>(null);
  const previousPositions = useRef(new Map<string, number>());
  const movementTimers = useRef(new Map<string, number>());
  const [mode, setMode] = useState<TimingMode>("interval");
  const [rowSize, setRowSize] = useState(32);
  const [moves, setMoves] = useState<Record<string, Direction>>({});
  const renderEntries = [...entries].sort((a, b) => a.driverId.localeCompare(b.driverId));

  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => {
      setRowSize(
        Math.max(26, Math.min(34, Math.floor(el.clientHeight / Math.max(1, entries.length))))
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [entries.length]);

  useLayoutEffect(() => {
    const el = nameMeasure.current;
    if (!el) return;
    const measure = () => onWidth(Math.ceil(el.getBoundingClientRect().width) + rowSize + 134);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [rowSize, onWidth]);

  useLayoutEffect(() => {
    const next: Record<string, Direction> = {};
    for (const entry of entries) {
      const before = previousPositions.current.get(entry.driverId);
      if (before !== undefined && before !== entry.position) {
        next[entry.driverId] = entry.position < before ? "up" : "down";
      }
    }
    previousPositions.current = new Map(entries.map((entry) => [entry.driverId, entry.position]));
    if (!Object.keys(next).length) return;
    setMoves((current) => ({ ...current, ...next }));
    for (const id of Object.keys(next)) {
      clearTimeout(movementTimers.current.get(id));
      movementTimers.current.set(
        id,
        window.setTimeout(() => {
          setMoves((current) => {
            const remaining = { ...current };
            delete remaining[id];
            return remaining;
          });
          movementTimers.current.delete(id);
        }, 1350)
      );
    }
  }, [entries]);

  useLayoutEffect(() => {
    const timers = movementTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <aside className="timing-tower" aria-label="Хронометраж гонки">
      <div ref={nameMeasure} className="timing-name-measure font-mono" aria-hidden="true">
        {entries.map((entry) => (
          <span className="timing-name" key={entry.driverId}>
            {resolveLiveDriverName(entry.driverId, entry.pilotName)}
          </span>
        ))}
      </div>
      <div className="tower-lap font-mono">
        <div className="tower-lap-content">
          <KdafikLogo alt="Kdafik Racing" className="tower-logo" />
          <div className="tower-lap-count">
            <span>Круг</span>
            <div>
              <strong>{lap}</strong>
              <span>/ {totalLaps}</span>
            </div>
          </div>
        </div>
        <div
          className="race-distance-track"
          role="progressbar"
          aria-label="Дистанция гонки"
          aria-valuenow={Math.round(progress * 100)}
        >
          <div style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
      <div className="timing-mode border-b border-line bg-background/70 font-mono">
        <label htmlFor="live-timing-mode">Хронометраж</label>
        <select
          id="live-timing-mode"
          value={mode}
          onChange={(event) => setMode(event.target.value as TimingMode)}
        >
          <option value="interval">До впереди, с</option>
          <option value="leader">До лидера, с</option>
          <option value="last">Последний круг</option>
        </select>
      </div>
      <div
        ref={viewport}
        data-testid="live-leaderboard-list"
        className="timing-viewport"
        tabIndex={0}
        aria-label="Прокрутка хронометража"
        onPointerDown={(event) => {
          const el = event.currentTarget;
          if (
            event.pointerType !== "mouse" ||
            event.button !== 0 ||
            el.scrollHeight <= el.clientHeight
          )
            return;
          drag.current = { y: event.clientY, top: el.scrollTop };
          el.setPointerCapture(event.pointerId);
          el.dataset.dragging = "true";
          el.focus({ preventScroll: true });
          event.preventDefault();
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          event.currentTarget.scrollTop = drag.current.top - (event.clientY - drag.current.y);
          onHover(null);
        }}
        onLostPointerCapture={(event) => {
          drag.current = null;
          delete event.currentTarget.dataset.dragging;
        }}
        onPointerLeave={() => onHover(null)}
      >
        <div
          className="timing-rows"
          role="table"
          aria-label="Положение пилотов"
          style={
            { height: rowSize * entries.length, "--row-size": `${rowSize}px` } as CSSProperties
          }
        >
          {renderEntries.map((entry) => {
            const direction = moves[entry.driverId];
            const retired = entry.status === "DNF";
            const pit = entry.status === "IN_PITS";
            const accent = getReadableTeamAccent(entry.teamColor || "#64748b");
            return (
              <div
                key={entry.driverId}
                role="row"
                aria-rowindex={entry.position}
                className={cn(
                  "timing-row font-mono uppercase",
                  retired && "timing-retired",
                  playerDriverIds.includes(entry.driverId) && "timing-player"
                )}
                data-driver={entry.driverId}
                data-position={entry.position}
                data-direction={direction ?? "none"}
                data-testid={`live-leaderboard-row-${entry.id}`}
                onPointerEnter={() => {
                  if (!drag.current) onHover(entry.driverId);
                }}
                style={
                  {
                    transform: `translateY(${(entry.position - 1) * rowSize}px)`,
                    zIndex: direction === "up" ? 40 : direction === "down" ? 20 : 1,
                    "--team-accent": accent
                  } as CSSProperties
                }
              >
                <div
                  role="cell"
                  className={cn("position-square", entry.position === 1 && "position-leader")}
                >
                  {direction ? (
                    <span
                      className={cn("race-results-delta", `race-results-delta-${direction}`)}
                      role="img"
                      aria-label={`${direction === "up" ? "Поднялся" : "Опустился"}, позиция ${entry.position}`}
                    >
                      <Triangle
                        className={cn(
                          "size-2.5 fill-current",
                          direction === "down" && "rotate-180"
                        )}
                      />
                    </span>
                  ) : (
                    entry.position
                  )}
                </div>
                <div role="cell" className="timing-team">
                  <TeamIcon className="size-[18px]" teamId={entry.teamId} color={accent} />
                </div>
                <div role="cell" className="min-w-0">
                  <span className="timing-name">
                    {resolveLiveDriverName(entry.driverId, entry.pilotName)}
                  </span>
                </div>
                <div
                  role="cell"
                  className={cn("timing-value-cell", pit && "text-[color:var(--team-accent)]")}
                >
                  {timingValue(entry, mode)}
                </div>
                <div role="cell" className="timing-tyre">
                  {!pit && !retired && <LiveTireIndicator compound={entry.tireCompound} />}
                </div>
                <div role="cell" className="timing-marker">
                  {entry.status === "FINISHED" ? (
                    <span className="finish-flag" role="img" aria-label="Финишировал" />
                  ) : entry.isFastestLap ? (
                    <Timer className="size-3.5 text-violet-400" aria-label="Быстрейший круг" />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        {!entries.length && (
          <p className="p-3 font-mono text-xs text-muted-foreground">Ожидание данных</p>
        )}
      </div>
    </aside>
  );
}
