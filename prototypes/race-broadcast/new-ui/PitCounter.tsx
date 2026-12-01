import type { CSSProperties } from "react";
import { TeamIcon } from "@/shared/ui/TeamIcon";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { cn } from "@/shared/lib/utils";
import type { DemoState, Driver, Pit } from "./demo-model";
import { BroadcastReveal } from "./BroadcastReveal";

type PitFrame = { pit: Pit; driver: Driver };
function PitCard({ frame }: { frame: PitFrame }) {
  const { pit: p, driver: d } = frame;
  const result = p.serviceDone && p.resultAge < 1.8;
  return (
    <div
      className="pit-card font-mono uppercase"
      data-pit-phase={
        result ? "service-result" : p.ended !== null ? "complete" : "total"
      }
      role="group"
      aria-label={`Пит-стоп: ${d.first} ${d.last}`}
      style={
        { "--team-accent": getReadableTeamAccent(d.teamColor) } as CSSProperties
      }
    >
      <div className="pit-broadcast-head">
        <span>{d.position}</span>
        <TeamIcon
          className="size-5 shrink-0"
          teamId={d.teamId}
          color={d.teamColor}
        />
        <strong>{d.last}</strong>
      </div>
      <div className="pit-broadcast-body">
        <span className="pit-broadcast-label">
          {result ? (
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
          className={cn("pit-broadcast-value", result && "pit-result")}
          data-pit-value
        >
          {(result ? p.service : p.elapsed).toFixed(1)}
        </span>
      </div>
    </div>
  );
}

export function PitCounter({ state }: { state: DemoState }) {
  const p = state.pit;
  const d = p
    ? state.drivers.find((driver) => driver.driverId === p.driverId)
    : undefined;
  const content =
    p && d
      ? {
          id: `pit:${p.driverId}:${p.entryDistance}`,
          node: <PitCard frame={{ pit: p, driver: d }} />,
        }
      : null;
  return (
    <BroadcastReveal
      content={content}
      playing={state.playing}
      offline={state.offline}
      className="pit-broadcast"
    />
  );
}
