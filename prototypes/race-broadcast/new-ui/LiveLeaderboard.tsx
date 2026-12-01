import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Timer, Triangle } from "lucide-react";
import { KdafikLogo } from "@/shared/ui/KdafikLogo";
import { TeamIcon } from "@/shared/ui/TeamIcon";
import { LiveTireIndicator } from "@/pages/live-race/ui/LiveTireIndicator";
import { cn } from "@/shared/lib/utils";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { formatLap, type Driver } from "./demo-model";

// Adapted from the project's LiveLeaderboard: existing identity, tyre and status primitives.
export function LiveLeaderboard({
  entries,
  lap,
  progress,
  mode,
  onMode,
  onHover,
  onWidth,
}: {
  entries: Driver[];
  lap: number;
  progress: number;
  mode: string;
  onMode: (value: string) => void;
  onHover: (id: string | null) => void;
  onWidth: (width: number) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const nameMeasure = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; top: number } | null>(null);
  const [nameWidth, setNameWidth] = useState(130);
  const oldPositions = useRef(new Map<string, number>());
  const movementTimers = useRef(new Map<string, number>());
  const [rowSize, setRowSize] = useState(32);
  const [moves, setMoves] = useState<Record<string, "up" | "down">>({});
  const order = entries.map((d) => d.driverId).join("|");
  useLayoutEffect(() => {
    let active = true;
    const measure = () => {
      if (!active || !nameMeasure.current) return;
      const width = Math.ceil(
        nameMeasure.current.getBoundingClientRect().width,
      );
      setNameWidth(width);
      onWidth(width + rowSize + 23 + 75 + 17 + 18 + 1);
    };
    measure();
    void document.fonts.ready.then(measure);
    return () => {
      active = false;
    };
  }, [rowSize, onWidth]);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () =>
      setRowSize(
        Math.max(
          26,
          Math.min(34, Math.floor(el.clientHeight / entries.length)),
        ),
      );
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [entries.length]);
  useLayoutEffect(() => {
    const next: Record<string, "up" | "down"> = {};
    entries.forEach((d, i) => {
      const before = oldPositions.current.get(d.driverId);
      if (before !== undefined && before !== i)
        next[d.driverId] = i < before ? "up" : "down";
    });
    oldPositions.current = new Map(entries.map((d, i) => [d.driverId, i]));
    if (Object.keys(next).length)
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
        }, 1350),
      );
    }
    // Positions change only when this key changes; timing updates preserve the movement window.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);
  useLayoutEffect(() => {
    const timers = movementTimers.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, []);
  return (
    <div
      className="timing-tower"
      style={{ "--name-width": `${nameWidth}px` } as CSSProperties}
    >
      <div
        ref={nameMeasure}
        className="timing-name-measure font-mono"
        aria-hidden="true"
      >
        {entries.map((d) => (
          <span className="timing-name" key={d.driverId}>
            {d.first} {d.last}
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
              <span>/ 53</span>
            </div>
          </div>
        </div>
        <div className="race-distance-track">
          <div style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
      <div className="timing-mode border-b border-line bg-background/70 font-mono">
        <label htmlFor="timing-mode">Хронометраж</label>
        <select
          id="timing-mode"
          value={mode}
          onChange={(e) => onMode(e.target.value)}
        >
          <option value="interval">До впереди, с</option>
          <option value="leader">До лидера, с</option>
          <option value="last">Последний круг</option>
        </select>
      </div>
      <div
        className="timing-viewport"
        ref={viewport}
        tabIndex={0}
        aria-label="Прокрутка хронометража"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse" || e.button !== 0) return;
          drag.current = { y: e.clientY, top: e.currentTarget.scrollTop };
          e.currentTarget.setPointerCapture(e.pointerId);
          e.currentTarget.dataset.dragging = "true";
          e.preventDefault();
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          e.currentTarget.scrollTop =
            drag.current.top - (e.clientY - drag.current.y);
          onHover(null);
        }}
        onPointerUp={(e) => {
          drag.current = null;
          delete e.currentTarget.dataset.dragging;
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onLostPointerCapture={(e) => {
          drag.current = null;
          delete e.currentTarget.dataset.dragging;
        }}
        onPointerLeave={() => onHover(null)}
      >
        <div
          className="timing-rows"
          role="table"
          aria-label="Положение пилотов"
          style={
            {
              height: rowSize * entries.length,
              "--row-size": `${rowSize}px`,
            } as CSSProperties
          }
        >
          {[...entries]
            .sort((a, b) => a.driverId.localeCompare(b.driverId))
            .map((d) => {
              const i = entries.findIndex(
                (entry) => entry.driverId === d.driverId,
              );
              const direction = moves[d.driverId];
              const retired = d.status === "OUT";
              const pit = d.status === "IN_PITS";
              const finished = d.status === "FINISHED";
              const label =
                d.status === "GRID"
                  ? "На старте"
                  : retired
                    ? "Выбыл"
                    : pit
                      ? "в питах"
                      : finished
                        ? "Финиш"
                        : mode === "last"
                          ? formatLap(d.lastLapTimeMs)
                          : i === 0
                            ? "Лидер"
                            : `+${((mode === "leader" ? d.gapToLeaderMs : d.gapToAheadMs)! / 1000).toFixed(3)}`;
              const accent = getReadableTeamAccent(d.teamColor);
              return (
                <div
                  key={d.driverId}
                  role="row"
                  aria-rowindex={i + 1}
                  className={cn(
                    "timing-row font-mono uppercase",
                    retired && "timing-retired",
                  )}
                  data-driver={d.driverId}
                  onPointerEnter={() => {
                    if (!drag.current) onHover(d.driverId);
                  }}
                  onFocus={() => onHover(d.driverId)}
                  data-direction={direction ?? "none"}
                  data-position={i + 1}
                  style={
                    {
                      transform: `translateY(${i * rowSize}px)`,
                      zIndex:
                        direction === "up" ? 40 : direction === "down" ? 20 : 1,
                      "--team-accent": accent,
                    } as CSSProperties
                  }
                >
                  <div
                    role="cell"
                    className={cn(
                      "position-square",
                      i === 0 && "position-leader",
                    )}
                    data-position-square
                  >
                    {direction ? (
                      <span
                        className={cn(
                          "race-results-delta",
                          direction === "up"
                            ? "race-results-delta-up"
                            : "race-results-delta-down",
                        )}
                        role="img"
                        aria-label={
                          direction === "up" ? "Поднялся" : "Опустился"
                        }
                      >
                        <Triangle
                          className={cn(
                            "h-2.5 w-2.5 fill-current",
                            direction === "down" && "rotate-180",
                          )}
                        />
                      </span>
                    ) : (
                      <span>{i + 1}</span>
                    )}
                  </div>
                  <div role="cell" className="timing-team">
                    <TeamIcon
                      className="size-[18px]"
                      teamId={d.teamId}
                      color={accent}
                    />
                  </div>
                  <div role="cell" className="min-w-0">
                    <span className="timing-name">
                      {d.first} {d.last}
                    </span>
                  </div>
                  <div
                    role="cell"
                    className={cn(
                      "timing-value-cell",
                      pit && "text-[color:var(--team-accent)]",
                    )}
                  >
                    {label}
                  </div>
                  <div role="cell" className="timing-tyre">
                    {!pit && !retired && (
                      <LiveTireIndicator compound={d.tireCompound} />
                    )}
                  </div>
                  <div role="cell" className="timing-marker">
                    {finished ? (
                      <span
                        className="finish-flag"
                        role="img"
                        aria-label="Финишировал"
                      />
                    ) : d.isFastestLap ? (
                      <Timer
                        className="size-3.5 text-violet-400"
                        aria-label="Быстрейший круг"
                      />
                    ) : null}
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
