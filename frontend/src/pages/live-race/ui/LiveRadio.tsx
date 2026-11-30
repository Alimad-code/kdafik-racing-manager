import type { CSSProperties } from "react";
import { getDriver } from "@/features/season/lib/seasonViewData";
import { TeamIcon } from "@/shared/ui";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { resolveLiveDriverName } from "../model/liveDriverName";
import type { RadioMessage } from "../model/useLiveRace";

export function LiveRadio({ message }: { message: RadioMessage }) {
  const driver = getDriver(message.driverId);
  const accent = getReadableTeamAccent(message.teamColor || "#64748b");

  return (
    <div
      className="broadcast-radio font-mono uppercase"
      data-testid="live-radio-overlay"
      data-source={message.source}
      style={{ "--team-accent": accent } as CSSProperties}
    >
      <div className="radio-broadcast-head">
        <p>{resolveLiveDriverName(message.driverId, message.pilotName)}</p>
        <strong>Радио</strong>
      </div>
      <div className="radio-broadcast-identity">
        {driver.code !== "---" && <span className="radio-car-number">{driver.number}</span>}
        <span className="radio-signal" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <TeamIcon teamId={message.teamId} color={accent} />
      </div>
      <div className="radio-broadcast-message">
        <p>{message.text}</p>
      </div>
    </div>
  );
}
