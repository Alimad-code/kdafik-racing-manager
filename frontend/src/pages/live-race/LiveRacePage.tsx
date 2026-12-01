import { useEffect, useRef, useMemo, useState, type CSSProperties } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";
import { PageHeader } from "@/shared/ui";
import { useBroadcastRouteReady } from "@/shared/ui/broadcastRouteReadiness";
import { seasonRepository } from "@/features/season/api/seasonDataSource";
import { getTeam, getTrack, getCurrentStage } from "@/features/season/lib/seasonViewData";
import { getGrandPrixTitle } from "@/pages/_shared/race-weekend";
import { useSeasonStore } from "@/features/season/model/useSeasonStore";
import { LiveRaceMap } from "./ui/LiveRaceMap";
import { LiveTimingTower } from "./ui/LiveTimingTower";
import { LivePitwall } from "./ui/LivePitwall";
import { BroadcastChannel } from "./ui/BroadcastChannel";
import { LivePitCounter } from "./ui/LivePitCounter";
import { StartNotification } from "./ui/StartNotification";
import { useLiveRace } from "./model/useLiveRace";
import { resolveLiveDriverName } from "./model/liveDriverName";
import type { CarPosition, LeaderboardEntry } from "./model/useLiveRace";
import "./liveRace.css";

const GRID_FRONT_OFFSET_METERS = 6;
const GRID_ROW_SPACING_METERS = 12;
const GRID_SLOT_STAGGER_METERS = 6;
const GRID_LANE_OFFSET_METERS = 4.5;

const LIGHT_COUNT = 5;
const FIRST_LIGHT_MS = 1200;
const LIGHT_STEP_MS = 600;
const RACE_START_MS = 5300;
const LIGHTS_OUT_HOLD_MS = 1250;

export function LiveRacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const stageId = id || getCurrentStage().id;
  const stage =
    seasonRepository.getStages().find((item) => item.id === stageId) ?? getCurrentStage();
  const track = getTrack(stage.trackId);
  const selectedDriverIds = useSeasonStore((state) => state.selectedDriverIds);
  const selectedTeamId = useSeasonStore((state) => state.selectedTeamId);
  const selectedTeam = getTeam(selectedTeamId ?? "");
  const qualifyingResults = seasonRepository.getQualifyingResultsByStage(stage.id);
  const routeReady = useBroadcastRouteReady();
  const [startStep, setStartStep] = useState<number | null>(null);
  const [hoveredDriverId, setHoveredDriverId] = useState<string | null>(null);
  const [towerWidth, setTowerWidth] = useState(270);
  const countdownReady = startStep !== null;
  const raceStarted = startStep !== null && startStep > LIGHT_COUNT;
  const lightsOut = startStep === LIGHT_COUNT + 1;
  const showStartLights = countdownReady && (!raceStarted || lightsOut);

  const startingTiresJson = JSON.stringify(
    Object.fromEntries(
      Array.from(searchParams.entries())
        .filter(([key]) => key.startsWith("tire_"))
        .map(([key, value]) => [key.replace("tire_", ""), value])
    )
  );

  const startingTires = useMemo(() => {
    return JSON.parse(startingTiresJson) as Record<string, string>;
  }, [startingTiresJson]);

  const {
    isConnected,
    raceStatus,
    leaderboard,
    carPositions,
    radioMessage,
    broadcastEvent,
    sendCommand,
    showRadioMessage
  } = useLiveRace(stageId, startingTires, raceStarted);
  const refreshSeason = useSeasonStore((state) => state.refreshSeason);
  const restoreRaceResults = useSeasonStore((state) => state.restoreRaceResults);

  const [currentSpeed, setCurrentSpeed] = useState(1);

  const gridPreviewCars = useMemo<CarPosition[]>(() => {
    const circuitLengthMeters = Math.max(1, track.lengthKm * 1000);

    return [...qualifyingResults]
      .sort((left, right) => left.position - right.position)
      .map((row) => {
        const rowIndex = Math.floor((row.position - 1) / 2);
        const lane = (row.position - 1) % 2;
        const distance = -(
          GRID_FRONT_OFFSET_METERS +
          rowIndex * GRID_ROW_SPACING_METERS +
          lane * GRID_SLOT_STAGGER_METERS
        );

        return {
          driver_id: row.driverId,
          team_id: row.teamId,
          team_color: getTeam(row.teamId).color,
          lap_percentage: Math.max(0, Math.min(1, 1 + distance / circuitLengthMeters)),
          distance_meters: distance,
          position: row.position,
          grid_position: row.position,
          grid_row: rowIndex + 1,
          grid_lane: lane,
          lane_offset_meters: lane === 0 ? -GRID_LANE_OFFSET_METERS : GRID_LANE_OFFSET_METERS,
          status: "RACING"
        };
      });
  }, [qualifyingResults, track.lengthKm]);

  const setSpeed = (speed: number) => {
    setCurrentSpeed(speed);
    sendCommand("SET_SPEED", "", { multiplier: speed });
  };

  const displayedEntries: LeaderboardEntry[] = leaderboard.length
    ? leaderboard
    : gridPreviewCars.map((car) => ({
        id: car.driver_id,
        driverId: car.driver_id,
        position: car.position ?? 1,
        pilotName: resolveLiveDriverName(car.driver_id),
        teamId: car.team_id,
        teamColor: car.team_color,
        gap: "",
        lap: 1,
        status: "GRID",
        tireCompound: startingTires[car.driver_id],
        tireCondition: 100,
        tireAge: 0
      }));

  function orderPitStop(entry: LeaderboardEntry, compound: string) {
    sendCommand("BOX_THIS_LAP", entry.id, { target_tires: compound });
    showRadioMessage({
      id: `team-radio-${entry.id}-${Date.now()}`,
      driverId: entry.driverId,
      pilotName: resolveLiveDriverName(entry.driverId, entry.pilotName),
      teamId: entry.teamId,
      teamColor: entry.teamColor,
      source: "team",
      text: "В боксы, в боксы",
      timestamp: Date.now()
    });
  }

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredRaceRef = useRef(false);

  useEffect(() => {
    if (!routeReady || countdownReady) return;
    const frame = window.requestAnimationFrame(() => setStartStep(0));
    return () => window.cancelAnimationFrame(frame);
  }, [routeReady, countdownReady]);

  useEffect(() => {
    if (!countdownReady) return;
    const timers = Array.from({ length: LIGHT_COUNT }, (_, index) =>
      window.setTimeout(() => setStartStep(index + 1), FIRST_LIGHT_MS + index * LIGHT_STEP_MS)
    );
    timers.push(
      window.setTimeout(() => setStartStep(LIGHT_COUNT + 1), RACE_START_MS),
      window.setTimeout(() => setStartStep(LIGHT_COUNT + 2), RACE_START_MS + LIGHTS_OUT_HOLD_MS)
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [countdownReady]);

  // Auto-redirect or show view results when finished
  useEffect(() => {
    if (raceStatus.isFinished && !restoredRaceRef.current) {
      restoredRaceRef.current = true;
      const restoreAndNavigate = async () => {
        try {
          await restoreRaceResults(stageId, { waitForAutosave: true });
          await refreshSeason();

          setTimeout(() => {
            navigate(ROUTES.raceResults);
          }, 2000);
        } catch (err) {
          console.error("Failed to restore live race results:", err);
          navigate(ROUTES.raceResults);
        }
      };

      timerRef.current = setTimeout(restoreAndNavigate, 5000);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [raceStatus.isFinished, navigate, refreshSeason, restoreRaceResults, stageId]);

  return (
    <div className="live-race-page flex flex-col gap-3">
      <PageHeader title={getGrandPrixTitle(track)} />

      <section
        data-testid="live-race-panel"
        className="race-panel live-race-layout bg-surface"
        style={{ "--tower-width": `${towerWidth}px` } as CSSProperties}
      >
        <LiveTimingTower
          entries={displayedEntries}
          lap={raceStatus.currentLap}
          totalLaps={leaderboard.length ? raceStatus.totalLaps : track.laps}
          progress={raceStatus.progress}
          playerDriverIds={selectedDriverIds}
          onHover={setHoveredDriverId}
          onWidth={setTowerWidth}
        />
        <div className="race-center">
          <div data-testid="live-race-map-stage" className="race-map-stage">
            <LiveRaceMap
              svgPath={track.svgPath}
              geometryLayers={track.geometryLayers}
              country={track.country}
              trackFlag={raceStatus.trackFlag}
              cars={carPositions.length ? carPositions : gridPreviewCars}
              playerDriverIds={selectedDriverIds}
              hoveredDriverId={hoveredDriverId}
              startingGrid={!carPositions.length}
              speedMultiplier={currentSpeed}
              trackWetness={raceStatus.trackWetness}
            />

            {raceStarted && !showStartLights && !isConnected && !raceStatus.isFinished && (
              <div className="race-disconnected font-mono text-xs" role="status">
                Нет связи с трансляцией
              </div>
            )}
          </div>
          <div className="lower-deck">
            <BroadcastChannel event={broadcastEvent} radio={radioMessage} />
            <LivePitCounter
              entries={leaderboard}
              playerDriverIds={selectedDriverIds}
              timeRate={raceStatus.gameTimeRate}
              connected={isConnected}
            />
            <StartNotification
              lights={showStartLights ? (lightsOut ? 0 : startStep) : null}
              lightsOut={lightsOut}
            />
          </div>
        </div>
        <LivePitwall
          status={raceStatus}
          entries={displayedEntries}
          team={selectedTeam}
          playerDriverIds={selectedDriverIds}
          ready={isConnected && leaderboard.length > 0 && !raceStatus.isFinished}
          speed={currentSpeed}
          resultsHref={raceStatus.isFinished ? ROUTES.raceResults : undefined}
          onPitStop={orderPitStop}
          onSpeed={setSpeed}
        />
      </section>
    </div>
  );
}
