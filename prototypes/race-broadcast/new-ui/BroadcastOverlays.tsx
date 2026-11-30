import { TeamIcon } from "@/shared/ui/TeamIcon";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { cn } from "@/shared/lib/utils";
import type { CSSProperties } from "react";
import type { DemoState } from "./demo-model";

// LiveRadio typography and team identity, adapted to the supplied broadcast references.
export function LiveRadio({ state }: { state: DemoState }) {
  const message = state.radio;
  if (!message)
    return (
      <div className="radio-idle font-mono">
        <span className="text-sm font-black uppercase">
          Командный радиоканал
        </span>
      </div>
    );
  const d = state.drivers.find((d) => d.driverId === message.driverId)!;
  const accent = getReadableTeamAccent(d.teamColor);
  return (
    <div
      className="broadcast-radio font-mono uppercase"
      data-radio
      data-source={message.source}
      style={{ "--team-accent": accent } as CSSProperties}
      role="status"
      aria-live="polite"
    >
      <div className="radio-broadcast-head">
        <p>
          {d.first} {d.last}
        </p>
        <strong>Радио</strong>
      </div>
      <div className="radio-broadcast-identity">
        <span className="radio-car-number">{d.number}</span>
        <span className="radio-signal" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <TeamIcon className="size-8" teamId={d.teamId} color={accent} />
      </div>
      <div className="radio-broadcast-message">
        <p
          className={cn(
            message.source === "driver" && "text-[color:var(--team-accent)]",
          )}
        >
          {message.text}
        </p>
      </div>
    </div>
  );
}

export function LiveBroadcastOverlay({ state }: { state: DemoState }) {
  const b = state.banner;
  if (!b) return null;
  const d = state.drivers.find((d) => d.driverId === b.driverId);
  const color = d
    ? getReadableTeamAccent(d.teamColor)
    : "hsl(var(--foreground))";
  if (d && (b.kind === "leader" || b.kind === "finish" || b.kind === "final"))
    return (
      <div
        className="broadcast-ribbon broadcast-result font-mono uppercase"
        data-broadcast-kind={b.kind}
        role="status"
        aria-live="polite"
        style={{ "--team-accent": color } as CSSProperties}
      >
        <strong className="ribbon-driver">
          {d.first} {d.last}
        </strong>
        <strong className="ribbon-result-title">{b.title}</strong>
        <span className="ribbon-car-number" aria-label={`Номер ${d.number}`}>
          {d.number}
        </span>
      </div>
    );
  if (d && b.kind === "fastest")
    return (
      <div
        className="broadcast-ribbon broadcast-fastest font-mono"
        data-broadcast-kind="fastest"
        role="status"
        aria-live="polite"
        style={{ "--team-accent": color } as CSSProperties}
      >
        <div className="ribbon-fastest-tag">
          <span className="ribbon-fastest-chevrons" aria-hidden="true" />
          <strong>Быстрейший круг</strong>
        </div>
        <div className="ribbon-fastest-identity">
          <div className="ribbon-fastest-driver">
            <span>{d.first}</span>
            <strong>{d.last}</strong>
          </div>
          <TeamIcon teamId={d.teamId} color={color} className="ribbon-team" />
        </div>
        <strong className="ribbon-lap-time">{b.value}</strong>
      </div>
    );
  return (
    <div
      className="broadcast-event font-mono uppercase"
      role="status"
      aria-live="polite"
      style={{ "--event-accent": color } as CSSProperties}
    >
      <span className="broadcast-event-title">{b.title}</span>
      <div className="broadcast-event-main">
        {d && (
          <TeamIcon
            teamId={d.teamId}
            color={d.teamColor}
            className="size-6 shrink-0"
          />
        )}
        {d && <strong>{d.pilotName}</strong>}
        {b.value && <b>{b.value}</b>}
      </div>
      {b.detail && <p>{b.detail}</p>}
    </div>
  );
}
