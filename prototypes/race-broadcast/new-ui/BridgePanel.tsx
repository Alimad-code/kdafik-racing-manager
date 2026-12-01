import { useState, type CSSProperties } from "react";
import { TeamIcon } from "@/shared/ui/TeamIcon";
import { WeatherIcon } from "@/shared/ui/WeatherIcon";
import { Button } from "@/shared/ui/Button";
import { LiveTireIndicator } from "@/pages/live-race/ui/LiveTireIndicator";
import {
  LIVE_TIRE_COMPOUNDS,
  liveTireLabels,
} from "@/pages/live-race/ui/liveTires";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { playerIds, type DemoEngine, type DemoState } from "./demo-model";

export function BridgePanel({
  engine,
  state,
}: {
  engine: DemoEngine;
  state: DemoState;
}) {
  const [menu, setMenu] = useState<string | null>(null);
  return (
    <aside className="pitwall font-mono" aria-label="Командный мостик">
      <div className="bridge-heading">
        <strong>Командный мостик</strong>
        <TeamIcon className="size-5" teamId="team-apex" color="#D91E36" />
      </div>
      <div className="bridge-players">
        {playerIds.map((id) => {
          const d = state.drivers.find((d) => d.driverId === id)!;
          const remaining = Math.round(d.tireCondition ?? 100);
          const disabled =
            state.startStage !== "racing" ||
            state.phase === "finished" ||
            state.offline ||
            !!state.pit ||
            !!state.pendingPit;
          return (
            <div
              className="bridge-driver"
              key={id}
              style={
                {
                  "--team-accent": getReadableTeamAccent(d.teamColor),
                } as CSSProperties
              }
            >
              <div className="bridge-driver-heading">
                <span className="bridge-position">П{d.position}</span>
                <strong>{d.pilotName}</strong>
                <span className="bridge-number">{d.number}</span>
              </div>
              <div className="bridge-tyre-info">
                <span className="flex items-center gap-2">
                  <LiveTireIndicator compound={d.tireCompound} />
                  {d.tyreAge} кр.
                </span>
                <span>
                  {d.status === "IN_PITS"
                    ? "В питах"
                    : d.position === 1
                      ? "Лидер"
                      : `+${((d.gapToLeaderMs ?? 0) / 1000).toFixed(3)}`}
                </span>
              </div>
              <div className="remaining-copy">
                <span>Остаток шин</span>
                <strong>{remaining}%</strong>
              </div>
              <div
                className="remaining-track"
                role="meter"
                aria-label={`Остаток шин: ${d.pilotName}`}
                aria-valuenow={remaining}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${remaining}%` }} />
              </div>
              <Button
                className="bridge-pit-button"
                variant="secondary"
                disabled={disabled}
                aria-expanded={menu === id}
                onClick={() => setMenu(menu === id ? null : id)}
              >
                Пит-стоп
              </Button>
              {menu === id && !disabled && (
                <div className="bridge-tyre-menu">
                  {LIVE_TIRE_COMPOUNDS.map((compound) => (
                    <button
                      key={compound}
                      onClick={() => {
                        engine.command("BOX_THIS_LAP", id, {
                          target_tires: compound,
                        });
                        setMenu(null);
                      }}
                    >
                      {liveTireLabels[compound]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="bridge-weather">
        <div>
          <span>Погода</span>
          <strong>
            <WeatherIcon value="none" className="size-4" />
            Без осадков
          </strong>
        </div>
        <div>
          <span>Воздух</span>
          <strong>26°C</strong>
        </div>
        <div>
          <span>Трасса</span>
          <strong>38°C</strong>
        </div>
      </div>
      <div className="bridge-speed">
        <span>Темп гонки</span>
        <div role="group" aria-label="Темп гонки">
          {[1, 2, 5].map((speed) => (
            <Button
              key={speed}
              variant={state.speed === speed ? "primary" : "secondary"}
              aria-label={`Скорость гонки ${speed}X`}
              aria-pressed={state.speed === speed}
              onClick={() => engine.setSpeed(speed)}
            >
              {speed}X
            </Button>
          ))}
        </div>
      </div>
    </aside>
  );
}
