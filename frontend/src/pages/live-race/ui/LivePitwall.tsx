import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { getDriver } from "@/features/season/lib/seasonViewData";
import { Button, TeamIcon, WeatherIcon } from "@/shared/ui";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { formatLiveGap } from "../model/liveTiming";
import { resolveLiveDriverName } from "../model/liveDriverName";
import type { LeaderboardEntry, RaceStatus } from "../model/useLiveRace";
import { LiveTireIndicator } from "./LiveTireIndicator";
import { LIVE_TIRE_COMPOUNDS, liveTireLabels } from "./liveTires";

const weatherLabels: Record<string, string> = {
  none: "Без осадков",
  light: "Лёгкий дождь",
  moderate: "Дождь",
  heavy: "Сильный дождь"
};

export function LivePitwall({
  status,
  entries,
  playerDriverIds,
  team,
  ready,
  speed,
  resultsHref,
  onPitStop,
  onSpeed
}: {
  status: RaceStatus;
  entries: LeaderboardEntry[];
  playerDriverIds: string[];
  team: { id: string; color: string };
  ready: boolean;
  speed: number;
  resultsHref?: string;
  onPitStop: (entry: LeaderboardEntry, compound: string) => void;
  onSpeed: (speed: number) => void;
}) {
  const [menu, setMenu] = useState<string | null>(null);

  return (
    <aside
      className="pitwall font-mono"
      data-testid="live-race-control-bar"
      aria-label="Командный мостик"
    >
      <div className="bridge-heading">
        <strong>Командный мостик</strong>
        <TeamIcon className="size-5" teamId={team.id} color={team.color} />
      </div>
      <div className="bridge-players">
        {playerDriverIds.map((id) => {
          const entry = entries.find((driver) => driver.driverId === id);
          const driver = getDriver(id);
          const name = resolveLiveDriverName(id, entry?.pilotName);
          const remaining = Math.round(Math.min(100, Math.max(0, entry?.tireCondition ?? 0)));
          const canBox = ready && entry?.status === "RACING" && entry.lap < status.totalLaps;
          const isMenuOpen = canBox && menu === id;
          return (
            <div
              className="bridge-driver"
              key={id}
              data-testid="player-driver-control"
              data-driver-id={id}
              style={
                {
                  "--team-accent": getReadableTeamAccent(entry?.teamColor || team.color)
                } as CSSProperties
              }
            >
              <div className="bridge-driver-heading">
                <span className="bridge-position">{entry ? `П${entry.position}` : "—"}</span>
                <strong>{name}</strong>
                {driver.code !== "---" && <span className="bridge-number">{driver.number}</span>}
              </div>
              <div className="bridge-tyre-info">
                <span className="flex items-center gap-2">
                  <LiveTireIndicator compound={entry?.tireCompound} />
                  {entry?.tireAge !== undefined && `${entry.tireAge} кр.`}
                </span>
                <span>
                  {entry?.status === "IN_PITS"
                    ? "В питах"
                    : entry?.status === "PIT_REQUESTED"
                      ? "Вызван в боксы"
                      : entry?.status === "DNF"
                        ? "Выбыл"
                        : entry?.status === "FINISHED"
                          ? "Финиш"
                          : entry?.position === 1
                            ? "Лидер"
                            : formatLiveGap(entry?.gapToLeaderMs)}
                </span>
              </div>
              <div className="remaining-copy">
                <span>Остаток шин</span>
                <strong>{entry?.tireCondition === undefined ? "—" : `${remaining}%`}</strong>
              </div>
              <div
                className="remaining-track"
                role="meter"
                aria-label={`Остаток шин: ${name}`}
                aria-valuenow={entry?.tireCondition === undefined ? undefined : remaining}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span style={{ width: `${remaining}%` }} />
              </div>
              <Button
                className="bridge-pit-button"
                variant="secondary"
                disabled={!canBox}
                aria-expanded={isMenuOpen}
                onClick={() => setMenu(menu === id ? null : id)}
              >
                Пит-стоп
              </Button>
              {isMenuOpen && entry && (
                <div
                  className="bridge-tyre-menu"
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setMenu(null);
                      event.currentTarget.parentElement?.querySelector("button")?.focus();
                    }
                  }}
                >
                  {LIVE_TIRE_COMPOUNDS.map((compound) => (
                    <button
                      type="button"
                      key={compound}
                      onClick={() => {
                        onPitStop(entry, compound);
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
      <div className="bridge-weather" data-testid="live-global-telemetry">
        <div>
          <span>Погода</span>
          <strong>
            <WeatherIcon value={status.precipitation} className="size-4" />
            <span data-testid="live-weather-label">
              {weatherLabels[status.precipitation] ?? status.precipitation}
            </span>
          </strong>
        </div>
        <div>
          <span>Трасса</span>
          <strong data-testid="live-track-temperature">{status.trackTemp.toFixed(1)}°C</strong>
        </div>
      </div>
      <div className="bridge-speed" data-testid="live-speed-control">
        {resultsHref ? (
          <Link
            className="block border border-line bg-secondary px-2 py-2 text-center text-xs font-black uppercase"
            to={resultsHref}
          >
            Открыть итоги
          </Link>
        ) : (
          <>
            <span>Темп гонки</span>
            <div role="group" aria-label="Темп гонки">
              {[1, 2, 5].map((value) => (
                <Button
                  key={value}
                  variant={speed === value ? "primary" : "secondary"}
                  aria-label={`Скорость гонки ${value}X`}
                  aria-pressed={speed === value}
                  disabled={!ready}
                  onClick={() => onSpeed(value)}
                >
                  {value}X
                </Button>
              ))}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
