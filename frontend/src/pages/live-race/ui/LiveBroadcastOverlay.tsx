import type { CSSProperties } from "react";
import { getDriver } from "@/features/season/lib/seasonViewData";
import { TeamIcon } from "@/shared/ui";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { formatBroadcastLapTime } from "../model/liveBroadcast";
import { resolveLiveDriverName } from "../model/liveDriverName";
import type { BroadcastEvent } from "../model/useLiveRace";

const resultTitles = {
  LEADER_CHANGED: "Новый лидер",
  FINAL_LAP_STARTED: "Начинает последний круг",
  RACE_WINNER: "Победитель гонки"
};

export function LiveBroadcastOverlay({ event }: { event: BroadcastEvent }) {
  const driver = getDriver(event.driverId);
  const name = resolveLiveDriverName(event.driverId, event.pilotName || event.pilotCode);
  const accent = getReadableTeamAccent(event.teamColor || "#64748b");
  const style = { "--team-accent": accent } as CSSProperties;

  if (event.type === "FASTEST_LAP") {
    return (
      <div
        className="broadcast-ribbon broadcast-fastest font-mono"
        data-testid="live-broadcast-overlay"
        data-broadcast-type={event.type}
        style={style}
      >
        <div className="ribbon-fastest-tag">
          <span className="ribbon-fastest-chevrons" aria-hidden="true" />
          <strong>Быстрейший круг</strong>
        </div>
        <div className="ribbon-fastest-identity">
          <div className="ribbon-fastest-driver">
            {driver.code !== "---" ? (
              <>
                <span>{driver.firstName}</span>
                <strong>{driver.lastName}</strong>
              </>
            ) : (
              <strong>{name}</strong>
            )}
          </div>
          <TeamIcon teamId={event.teamId} color={accent} className="ribbon-team" />
        </div>
        <strong className="ribbon-lap-time">
          {event.lapTimeMs === null ? "—" : formatBroadcastLapTime(event.lapTimeMs)}
        </strong>
      </div>
    );
  }
  return (
    <div
      className="broadcast-ribbon broadcast-result font-mono uppercase"
      data-testid="live-broadcast-overlay"
      data-broadcast-type={event.type}
      style={style}
    >
      <strong className="ribbon-driver">{name}</strong>
      <strong className="ribbon-result-title">{resultTitles[event.type]}</strong>
      {driver.code !== "---" && (
        <span className="ribbon-car-number" aria-label={`Номер ${driver.number}`}>
          {driver.number}
        </span>
      )}
    </div>
  );
}
