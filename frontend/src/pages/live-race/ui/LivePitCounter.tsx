import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { getDriver } from "@/features/season/lib/seasonViewData";
import { TeamIcon } from "@/shared/ui";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { resolveLiveDriverName } from "../model/liveDriverName";
import { interpolatePitGameSeconds } from "../model/pitTiming";
import type { LeaderboardEntry } from "../model/useLiveRace";
import { BroadcastReveal } from "./BroadcastReveal";

const STOP_RESULT_MS = 1800;
const PIT_COMPLETE_MS = 1700;

type PitDisplay = {
  id: string;
  entry: LeaderboardEntry;
  syncedAt: number;
  stopResult?: number;
  resultUntil?: number;
  endedAt?: number;
};

function completeUntil(display: PitDisplay) {
  return Math.max((display.endedAt ?? 0) + PIT_COMPLETE_MS, (display.resultUntil ?? 0) + 850);
}

export function LivePitCounter({
  entries,
  playerDriverIds,
  timeRate,
  connected
}: {
  entries: LeaderboardEntry[];
  playerDriverIds: string[];
  timeRate: number;
  connected: boolean;
}) {
  const [display, setDisplay] = useState<PitDisplay | null>(null);
  const [now, setNow] = useState(0);
  useLayoutEffect(() => {
    const syncedAt = Date.now();
    const active = entries.filter((entry) => entry.status === "IN_PITS");
    const playerPit = active.find((entry) => playerDriverIds.includes(entry.driverId));
    setDisplay((previous) => {
      const live = active.find((entry) => entry.id === previous?.entry.id);
      const next =
        live && (playerDriverIds.includes(live.driverId) || !playerPit)
          ? live
          : (playerPit ?? live ?? active[0]);
      const ended = previous?.endedAt && syncedAt >= completeUntil(previous);
      if (previous && !live && !ended && (!next || !playerDriverIds.includes(next.driverId))) {
        if (previous.endedAt) return previous;
        const finalEntry = entries.find((entry) => entry.id === previous.entry.id);
        const duration = finalEntry?.pitServiceDurationSeconds;
        const completedService =
          typeof duration === "number" &&
          (finalEntry?.pitServiceElapsedSeconds ?? 0) + 0.002 >= duration;
        return {
          ...previous,
          entry: finalEntry ?? previous.entry,
          endedAt: syncedAt,
          stopResult: previous.stopResult ?? (completedService ? duration : undefined),
          resultUntil:
            previous.resultUntil ?? (completedService ? syncedAt + STOP_RESULT_MS : undefined)
        };
      }
      if (!next) return null;
      const sameStop = next.id === previous?.entry.id && !previous.endedAt;
      const stopResult = sameStop ? previous.stopResult : undefined;
      const justCompletedService =
        next.pitPhase === "EXIT" &&
        typeof next.pitServiceDurationSeconds === "number" &&
        stopResult === undefined;
      return {
        id: sameStop ? previous.id : `pit:${next.id}:${syncedAt}`,
        entry: next,
        syncedAt,
        stopResult: justCompletedService ? next.pitServiceDurationSeconds! : stopResult,
        resultUntil: justCompletedService
          ? syncedAt + STOP_RESULT_MS
          : sameStop
            ? previous.resultUntil
            : undefined
      };
    });
    setNow(syncedAt);
  }, [entries, playerDriverIds]);

  const visible = display && (!display.endedAt || now < completeUntil(display));
  const hasDisplay = Boolean(visible);
  useEffect(() => {
    if (!hasDisplay) return;
    const timer = window.setInterval(() => setNow(Date.now()), 70);
    return () => window.clearInterval(timer);
  }, [hasDisplay]);

  const entry = visible ? display.entry : null;
  const showStop = entry && display?.stopResult !== undefined && now < (display.resultUntil ?? 0);
  const elapsed =
    entry && display
      ? interpolatePitGameSeconds({
          serverSeconds: entry.pitElapsedSeconds,
          syncedAtMs: display.syncedAt,
          nowMs: now,
          gameTimeRate: timeRate,
          active: connected && !display.endedAt
        })
      : 0;
  const fullName = entry ? resolveLiveDriverName(entry.driverId, entry.pilotName) : "";
  const driver = entry && getDriver(entry.driverId);
  const content =
    entry && display
      ? {
          id: display.id,
          node: (
            <div
              className="pit-card font-mono uppercase"
              data-testid={`pit-counter-${entry.id}`}
              data-pit-phase={showStop ? "service-result" : display.endedAt ? "complete" : "total"}
              role="group"
              aria-label={`Пит-стоп: ${fullName}`}
              style={
                {
                  "--team-accent": getReadableTeamAccent(entry.teamColor || "#64748b")
                } as CSSProperties
              }
            >
              <div className="pit-broadcast-head">
                <span>{entry.position}</span>
                <TeamIcon teamId={entry.teamId} color={entry.teamColor} />
                <strong>{driver && driver.code !== "---" ? driver.lastName : fullName}</strong>
              </div>
              <div className="pit-broadcast-body">
                <span className="pit-broadcast-label">
                  {showStop ? (
                    <>
                      Время
                      <br />
                      остановки
                    </>
                  ) : (
                    "В питах"
                  )}
                </span>
                <span
                  className={`pit-broadcast-value${showStop ? " pit-result" : ""}`}
                  data-testid={`pit-game-time-${entry.id}`}
                >
                  {(showStop ? display.stopResult! : elapsed).toFixed(1)}
                </span>
              </div>
            </div>
          )
        }
      : null;

  return (
    <div className="pit-slot">
      <BroadcastReveal content={content} />
    </div>
  );
}
