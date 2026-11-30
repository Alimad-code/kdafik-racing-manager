import { useRef, useEffect, useState, useMemo, useId } from "react";
import type { CarPosition, TrackFlag } from "../model/useLiveRace";
import type { TrackGeometryLayers } from "@/entities/track/model/track";
import { countryFlagUrl } from "@/shared/lib/countryFlags";
import { curbPalette } from "../model/curbPalettes";
import {
  advanceLateralMotion,
  requestLateralMotion,
  type LateralMotion
} from "../model/duelMotion";
import { useTrackViewport } from "@/shared/lib/useTrackViewport";
import { WetnessLayer } from "@/shared/ui/WetnessLayer";
import { getDriver } from "@/features/season/lib/seasonViewData";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";

interface LiveRaceMapProps {
  svgPath: string;
  geometryLayers?: TrackGeometryLayers | null;
  country: string;
  trackFlag: TrackFlag;
  cars: CarPosition[];
  playerDriverIds?: string[];
  hoveredDriverId?: string | null;
  startingGrid?: boolean;
  speedMultiplier?: number;
  trackWetness?: number;
}

type RenderCarPosition = CarPosition & {
  lateral_offset: number;
};

type MarkerProgress = { lap: number; meters?: number };

const LANE_OFFSET_SCALE = 2;
const MAX_LATERAL_OFFSET = 10;

function clampOffset(value: number) {
  return Math.max(-MAX_LATERAL_OFFSET, Math.min(MAX_LATERAL_OFFSET, value));
}

function carLateralOffset(car: CarPosition) {
  if (typeof car.lane_offset_meters === "number") {
    return clampOffset(car.lane_offset_meters * LANE_OFFSET_SCALE);
  }

  if (typeof car.grid_lane === "number" && (car.distance_meters ?? 0) < 0) {
    return car.grid_lane === 0 ? -MAX_LATERAL_OFFSET : MAX_LATERAL_OFFSET;
  }

  return car.is_attacking ? 3 : 0;
}

function shouldRenderCar(car: CarPosition) {
  const status = car.status?.toUpperCase();
  return status !== "DNF" && status !== "RETIRED" && status !== "OUT";
}

function getRenderCars(cars: CarPosition[]): RenderCarPosition[] {
  return cars.filter(shouldRenderCar).map((car) => ({
    ...car,
    lateral_offset: carLateralOffset(car)
  }));
}

function playerDriverCode(car: RenderCarPosition) {
  const driver = getDriver(car.driver_id);
  if (driver.code && driver.code !== "---") return driver.code.toUpperCase();

  return (car.code ?? car.pilot_name ?? car.driver_id).slice(0, 3).toUpperCase();
}

function CarMarker({
  car,
  pathElement,
  totalLength,
  pitPathElement,
  pitLength,
  highlighted,
  showLabel,
  speedMultiplier = 1
}: {
  car: RenderCarPosition;
  pathElement: SVGPathElement | null;
  totalLength: number;
  pitPathElement: SVGPathElement | null;
  pitLength: number;
  highlighted: boolean;
  showLabel: boolean;
  speedMultiplier?: number;
}) {
  const [displayProgress, setDisplayProgress] = useState<MarkerProgress>({
    lap: car.lap_percentage,
    meters: car.distance_meters
  });
  const targetProgressRef = useRef(displayProgress);
  const startProgressRef = useRef(displayProgress);
  const currentProgressRef = useRef(displayProgress);
  const lastTickTimeRef = useRef<number | null>(null);
  const [displayLateralOffset, setDisplayLateralOffset] = useState(car.lateral_offset);
  const lateralCurrentRef = useRef(car.lateral_offset);
  const lateralMotionRef = useRef<LateralMotion | null>(null);
  const pitEntry = car.pit_lane_entry_meters;
  const pitExit = car.pit_lane_exit_meters;
  const accent = useMemo(
    () => getReadableTeamAccent(car.team_color || "#64748b"),
    [car.team_color]
  );

  useEffect(() => {
    // New target position from backend
    const newTarget = { lap: car.lap_percentage, meters: car.distance_meters };

    // Snap logic: if tab was in background for a long time, just jump to target
    const currentPos = currentProgressRef.current;
    let diff = newTarget.lap - currentPos.lap;

    // Normalize diff for lap crossing
    if (diff < -0.5) diff += 1;
    if (diff > 0.5) diff -= 1;

    // If more than 10% track distance away, snap instead of sliding
    if (Math.abs(diff) > 0.1) {
      setDisplayProgress(newTarget);
      currentProgressRef.current = newTarget;
      startProgressRef.current = newTarget;
      targetProgressRef.current = newTarget;
      lastTickTimeRef.current = null; // Reset animation
    } else {
      startProgressRef.current = currentPos;
      targetProgressRef.current = newTarget;
      lastTickTimeRef.current = performance.now();
    }
  }, [car.lap_percentage, car.distance_meters]);

  useEffect(() => {
    const nextOffset = car.lateral_offset;
    if (Math.abs(nextOffset - lateralCurrentRef.current) > MAX_LATERAL_OFFSET * 1.8) {
      setDisplayLateralOffset(nextOffset);
      lateralCurrentRef.current = nextOffset;
      lateralMotionRef.current = null;
      return;
    }
    lateralMotionRef.current = requestLateralMotion(
      lateralMotionRef.current,
      lateralCurrentRef.current,
      nextOffset,
      performance.now()
    );
  }, [car.lateral_offset]);

  useEffect(() => {
    let requestRef: number;

    const animate = (time: DOMHighResTimeStamp) => {
      if (lastTickTimeRef.current !== null) {
        const elapsed = time - lastTickTimeRef.current;

        // Duration between ticks is 1000ms / multiplier
        const duration = 1000 / speedMultiplier;
        const t = Math.min(elapsed / duration, 1.0);

        const start = startProgressRef.current;
        const target = targetProgressRef.current;

        let diff = target.lap - start.lap;
        if (diff < -0.5) diff += 1;
        if (diff > 0.5) diff -= 1;

        const next = {
          lap: (start.lap + diff * t + 1) % 1,
          meters:
            start.meters !== undefined && target.meters !== undefined
              ? start.meters + (target.meters - start.meters) * t
              : target.meters
        };
        setDisplayProgress(next);
        currentProgressRef.current = next;
        if (t === 1) lastTickTimeRef.current = null;
      }

      if (lateralMotionRef.current) {
        const motion = advanceLateralMotion(lateralMotionRef.current, time);
        setDisplayLateralOffset(motion.value);
        lateralCurrentRef.current = motion.value;
        lateralMotionRef.current = motion.next;
      }

      requestRef = requestAnimationFrame(animate);
    };

    requestRef = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(requestRef);
  }, [speedMultiplier]);

  const point = useMemo(() => {
    if (!pathElement || totalLength === 0) return { x: 0, y: 0 };
    const meters = displayProgress.meters;
    if (
      pitPathElement &&
      pitLength > 0 &&
      meters !== undefined &&
      pitEntry !== undefined &&
      pitExit !== undefined &&
      pitExit > pitEntry &&
      meters >= pitEntry &&
      meters <= pitExit
    ) {
      return pitPathElement.getPointAtLength(
        (pitLength * (meters - pitEntry)) / (pitExit - pitEntry)
      );
    }
    const length = totalLength * displayProgress.lap;
    const base = pathElement.getPointAtLength(length);
    const before = pathElement.getPointAtLength(Math.max(0, length - 1));
    const after = pathElement.getPointAtLength(Math.min(totalLength, length + 1));
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const normalLength = Math.hypot(dx, dy) || 1;
    return {
      x: base.x + (-dy / normalLength) * displayLateralOffset,
      y: base.y + (dx / normalLength) * displayLateralOffset
    };
  }, [
    pathElement,
    totalLength,
    pitPathElement,
    pitLength,
    displayLateralOffset,
    displayProgress,
    pitEntry,
    pitExit
  ]);

  return (
    <g transform={`translate(${point.x} ${point.y})`}>
      {highlighted && <circle r="11" className="race-map-car-ring" />}
      <circle
        r={highlighted ? "7.5" : "6.5"}
        data-driver-id={car.driver_id}
        data-highlighted={highlighted}
        data-duel-id={car.duel_id ?? undefined}
        data-duel-phase={car.duel_phase ?? "NONE"}
        data-duel-role={car.duel_role ?? undefined}
        fill={accent}
        className="race-map-car-dot"
      />
      {showLabel && (
        <text
          className="race-map-car-label"
          x="14"
          y="-16"
          data-testid={`player-car-label-${car.driver_id}`}
        >
          {car.position} {playerDriverCode(car)}
        </text>
      )}
    </g>
  );
}

function StartFinishLine({
  pathElement,
  totalLength,
  roadWidth,
  startFinish
}: {
  pathElement: SVGPathElement | null;
  totalLength: number;
  roadWidth: number;
  startFinish?: TrackGeometryLayers["startFinish"];
}) {
  const patternId = useId();
  const frame = useMemo(() => {
    if (startFinish) return startFinish;
    if (!pathElement || totalLength === 0) return null;

    const start = pathElement.getPointAtLength(0);
    const after = pathElement.getPointAtLength(Math.min(totalLength, 12));
    return [start.x, start.y, (Math.atan2(after.y - start.y, after.x - start.x) * 180) / Math.PI];
  }, [pathElement, totalLength, startFinish]);

  if (!frame) return null;
  const [x, y, angle] = frame;

  return (
    <g data-testid="start-finish-line" transform={`translate(${x} ${y}) rotate(${angle})`}>
      <defs>
        <pattern id={patternId} width="6" height="8" patternUnits="userSpaceOnUse">
          <rect width="6" height="8" fill="#10151d" />
          <rect width="3" height="4" fill="#f2f4f8" />
          <rect x="3" y="4" width="3" height="4" fill="#f2f4f8" />
        </pattern>
      </defs>
      <rect x="-3" y={-roadWidth / 2} width="6" height={roadWidth} fill={`url(#${patternId})`} />
    </g>
  );
}

function CurbStrokes({
  paths,
  colors,
  width,
  stripeLength
}: {
  paths: readonly string[];
  colors: readonly string[];
  width: number;
  stripeLength: number;
}) {
  return (
    <g aria-hidden="true" data-testid="live-track-curbs">
      {paths.map((path, pathIndex) =>
        colors.map((color, index) => (
          <path
            key={`${pathIndex}-${color}`}
            d={path}
            fill="none"
            stroke={color}
            strokeWidth={width}
            className="race-map-track-stroke"
            strokeDasharray={
              index ? `${stripeLength} ${stripeLength * (colors.length - 1)}` : undefined
            }
            strokeDashoffset={index ? -index * stripeLength : undefined}
          />
        ))
      )}
    </g>
  );
}

export function LiveRaceMap({
  svgPath,
  geometryLayers,
  country,
  trackFlag,
  cars,
  playerDriverIds = [],
  hoveredDriverId,
  startingGrid = false,
  speedMultiplier = 1,
  trackWetness
}: LiveRaceMapProps) {
  const racingPath = geometryLayers?.racingLine || svgPath;
  const pitPath = geometryLayers?.pitLane;
  const pitOutline = geometryLayers?.pitLaneOutline || pitPath;
  const roadWidth = geometryLayers?.roadWidth ?? 34;
  const pitWidth = geometryLayers?.pitLaneWidth ?? roadWidth * (13 / 53);
  const curbs = geometryLayers?.curbs ?? [];
  const curbWidth = curbs.length ? roadWidth * (16 / 53) : roadWidth * 0.19;
  const colors = curbPalette(country);
  const flagUrl = countryFlagUrl(country);
  const pathRef = useRef<SVGPathElement>(null);
  const pitPathRef = useRef<SVGPathElement>(null);
  const geometryRef = useRef<SVGGElement>(null);
  const [lengths, setLengths] = useState({ race: 0, pit: 0 });
  const fittedViewBox = useTrackViewport(geometryRef, svgPath + (pitOutline ?? ""));
  const viewBox = geometryLayers?.viewBox || fittedViewBox;
  const [flagX, flagY, flagWidth, flagHeight] = viewBox.split(/\s+/).map(Number);

  useEffect(() => {
    try {
      setLengths({
        race: pathRef.current?.getTotalLength() ?? 0,
        pit: pitPathRef.current?.getTotalLength() ?? 0
      });
    } catch {
      setLengths({ race: 0, pit: 0 });
    }
  }, [racingPath, pitPath]);

  const renderCars = useMemo(() => getRenderCars(cars), [cars]);
  const orderedCars = useMemo(
    () =>
      renderCars
        .map((car) => ({
          car,
          priority:
            car.driver_id === hoveredDriverId
              ? 2
              : car.position === 1 || playerDriverIds.includes(car.driver_id)
                ? 1
                : 0
        }))
        .sort((a, b) => a.priority - b.priority),
    [hoveredDriverId, playerDriverIds, renderCars]
  );

  if (!svgPath) {
    return <p className="text-sm text-muted-foreground">Схема трассы недоступна</p>;
  }

  return (
    <div
      className="race-map-artwork"
      data-testid="live-track-map-frame"
      data-track-flag={trackFlag}
    >
      <div
        role="status"
        aria-hidden={trackFlag === "CLEAR"}
        data-testid="live-track-flag"
        className={`absolute inset-x-0 top-0 z-10 py-2 text-center font-mono text-xs font-black uppercase tracking-widest text-black transition-transform duration-300 motion-reduce:transition-none ${
          trackFlag === "CLEAR" ? "-translate-y-full" : "translate-y-0"
        } ${trackFlag === "YELLOW" ? "bg-yellow-400" : "bg-emerald-400"}`}
      >
        {trackFlag === "YELLOW" ? "Жёлтый флаг" : "Зелёный флаг"}
      </div>
      <svg
        className="block h-full w-full"
        role="group"
        aria-label="Схема трассы"
        data-testid="live-track-map"
        preserveAspectRatio="xMidYMid meet"
        viewBox={viewBox}
      >
        {flagUrl && (
          <image
            href={flagUrl}
            x={flagX}
            y={flagY}
            width={flagWidth}
            height={flagHeight}
            preserveAspectRatio="none"
            aria-hidden="true"
            className="race-map-country-flag"
            data-testid="live-country-flag"
          />
        )}
        <g ref={geometryRef}>
          {pitOutline && (
            <g className="race-map-track-stroke">
              <path d={pitOutline} stroke="#101319" strokeWidth={pitWidth + 2} />
              <path
                d={pitOutline}
                stroke="#7a8da7"
                strokeWidth={pitWidth}
                data-testid="live-pit-lane"
              />
            </g>
          )}
          <g className="race-map-track-stroke">
            <path d={svgPath} stroke="#090d13" strokeWidth={roadWidth + 8 / 3} />
          </g>
          {curbs.length === 0 && (
            <CurbStrokes
              paths={[svgPath]}
              colors={colors}
              width={roadWidth + curbWidth * 2}
              stripeLength={roadWidth * 0.8}
            />
          )}
          {curbs.length > 0 && (
            <CurbStrokes
              paths={curbs}
              colors={colors}
              width={curbWidth}
              stripeLength={roadWidth * (18 / 53)}
            />
          )}
          <path
            d={svgPath}
            className="race-map-road-edge race-map-track-stroke"
            strokeWidth={roadWidth + 2 / 3}
          />
          <path
            d={svgPath}
            className="race-map-road race-map-track-stroke"
            data-testid="live-track-road"
            strokeWidth={roadWidth}
          />
          {trackFlag !== "YELLOW" && (
            <g opacity=".25">
              <WetnessLayer
                svgPath={svgPath}
                trackWetness={trackWetness}
                strokeWidth={roadWidth * 0.8}
              />
            </g>
          )}
          {pitPath && (
            <path
              ref={pitPathRef}
              d={pitPath}
              fill="none"
              stroke="none"
              data-testid="live-pit-route"
            />
          )}
          <path ref={pathRef} d={racingPath} fill="none" stroke="none" />
        </g>
        {lengths.race > 0 && (
          <StartFinishLine
            pathElement={pathRef.current}
            totalLength={lengths.race}
            roadWidth={roadWidth}
            startFinish={geometryLayers?.startFinish}
          />
        )}
        {lengths.race > 0 &&
          orderedCars.map(({ car, priority }) => (
            <CarMarker
              key={car.driver_id}
              car={car}
              pathElement={pathRef.current}
              totalLength={lengths.race}
              pitPathElement={pitPathRef.current}
              pitLength={lengths.pit}
              highlighted={priority > 0}
              showLabel={priority > 0 && (!startingGrid || car.driver_id === hoveredDriverId)}
              speedMultiplier={speedMultiplier}
            />
          ))}
      </svg>
    </div>
  );
}
