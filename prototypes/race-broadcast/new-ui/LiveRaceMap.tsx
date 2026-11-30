import { useEffect, useRef } from "react";
import { getReadableTeamAccent } from "@/shared/lib/teamAccent";
import { playerIds, type DemoEngine, type DemoState } from "./demo-model";
import {
  CAR_RADIUS,
  PROMINENT_CAR_RADIUS,
  pitGeometry,
  driverPoint,
  startFrame,
  ROAD_HALF_WIDTH,
} from "./track-geometry";
import {
  authoredPath,
  authoredStrokeWidth,
  trackTransform,
  normalPath,
  authoredCurbs,
  authoredCurbWidth,
  authoredPitPoints,
  authoredPitWidth,
} from "./track-layout";

export function LiveRaceMap({
  engine,
  state,
  hoveredDriver,
}: {
  engine: DemoEngine;
  state: DemoState;
  hoveredDriver: string | null;
}) {
  const markers = useRef(new Map<string, SVGGElement>());
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0;
    function paint(now: number) {
      if (now - last > (reduced.matches ? 350 : 24)) {
        const s = engine.getState();
        for (const d of s.drivers) {
          const el = markers.current.get(d.driverId);
          if (!el) continue;
          let point = driverPoint(d);
          const onPit = s.pit?.driverId === d.driverId && s.pit.ended === null;
          if (onPit) {
            const p = pitGeometry.at(s.pit!.pathDistance);
            point = { ...point, ...p };
          }
          el.dataset.onPit = String(onPit);
          el.dataset.distance = d.distance.toFixed(3);
          el.dataset.lateral = point.offset.toFixed(3);
          el.dataset.racingOffset = point.offset.toFixed(3);
          el.dataset.laneSide = String(d.laneSide);
          el.dataset.laneBlend = d.laneBlend.toFixed(3);
          el.dataset.route = onPit ? "pit" : point.route;
          el.setAttribute(
            "transform",
            `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`,
          );
        }
        last = now;
      }
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [engine]);
  const grid = state.startStage !== "racing";
  return (
    <div
      className="race-map"
      data-yellow={state.phase === "yellow"}
      data-offline={state.offline}
    >
      <svg
        viewBox="-65 -60 1130 710"
        className="race-map-svg"
        role="group"
        aria-label="Схема трассы"
      >
        <defs>
          <path id="authored-racing-line" d={normalPath} />
        </defs>
        <g className="country-flag" aria-label="Флаг Италии" data-country="IT">
          <rect x="-65" y="-60" width="376.667" height="710" fill="#009246" />
          <rect
            x="311.667"
            y="-60"
            width="376.667"
            height="710"
            fill="#f1f2f1"
          />
          <rect
            x="688.334"
            y="-60"
            width="376.667"
            height="710"
            fill="#ce2b37"
          />
        </g>
        <g transform={trackTransform} data-source-pit="Italia1_pit.svg">
          <polyline
            className="pit-lane-ground"
            points={authoredPitPoints}
            style={{ strokeWidth: authoredPitWidth + 6 }}
          />
          <polyline
            className="pit-lane"
            points={authoredPitPoints}
            style={{ strokeWidth: authoredPitWidth }}
          />
        </g>
        <g transform={trackTransform} data-source-track="Italia1.svg">
          <path
            className="track-shadow"
            d={authoredPath}
            style={{ strokeWidth: authoredStrokeWidth + 8 }}
          />
          <path
            className="track-edge"
            d={authoredPath}
            style={{ strokeWidth: authoredStrokeWidth + 2 }}
          />
          <path
            className="track-road"
            d={authoredPath}
            style={{ strokeWidth: authoredStrokeWidth }}
            data-source-stroke={authoredStrokeWidth}
          />
        </g>
        <g
          className="track-curbs"
          transform={trackTransform}
          data-source-curbs="Italia1_curb.svg"
          aria-hidden="true"
        >
          {authoredCurbs.map((curb) => (
            <g key={curb.name} data-curb={curb.name}>
              <polyline
                className="curb-base"
                points={curb.points}
                style={{ strokeWidth: authoredCurbWidth }}
              />
              <polyline
                className="curb-stripes curb-green"
                points={curb.points}
                style={{
                  strokeWidth: authoredCurbWidth,
                  strokeDasharray: "18 36",
                }}
              />
              <polyline
                className="curb-stripes curb-red"
                points={curb.points}
                style={{
                  strokeWidth: authoredCurbWidth,
                  strokeDasharray: "18 36",
                  strokeDashoffset: -36,
                }}
              />
            </g>
          ))}
        </g>
        <g
          data-testid="start-finish-line"
          transform={`translate(${startFrame.x} ${startFrame.y}) rotate(${(Math.atan2(startFrame.ty, startFrame.tx) * 180) / Math.PI})`}
        >
          <rect
            x="-3"
            y={-ROAD_HALF_WIDTH}
            width="6"
            height={ROAD_HALF_WIDTH * 2}
            fill="url(#start-checkers)"
          />
          <defs>
            <pattern
              id="start-checkers"
              width="6"
              height="8"
              patternUnits="userSpaceOnUse"
            >
              <rect width="6" height="8" fill="#10151d" />
              <rect width="3" height="4" fill="#f2f4f8" />
              <rect x="3" y="4" width="3" height="4" fill="#f2f4f8" />
            </pattern>
          </defs>
        </g>
        {state.drivers
          .filter((d) => d.status !== "OUT")
          .sort(
            (a, b) =>
              Number(playerIds.includes(a.driverId)) -
              Number(playerIds.includes(b.driverId)),
          )
          .map((d) => {
            const prominent =
              playerIds.includes(d.driverId) ||
              d.position === 1 ||
              hoveredDriver === d.driverId;
            return (
              <g
                key={d.driverId}
                className="map-car"
                data-car={d.driverId}
                data-highlighted={prominent}
                data-role={
                  state.duel?.attackerId === d.driverId
                    ? "attacker"
                    : state.duel?.defenderId === d.driverId
                      ? "defender"
                      : "normal"
                }
                ref={(el) => {
                  if (el) markers.current.set(d.driverId, el);
                  else markers.current.delete(d.driverId);
                }}
                aria-label={d.pilotName}
              >
                {prominent && <circle r="11" className="car-ring" />}
                <circle
                  r={prominent ? PROMINENT_CAR_RADIUS : CAR_RADIUS}
                  fill={getReadableTeamAccent(d.teamColor)}
                  className="car-dot"
                />
                {prominent && (!grid || hoveredDriver === d.driverId) && (
                  <text className="car-label" x="14" y="-16">
                    {d.position} {d.code}
                  </text>
                )}
              </g>
            );
          })}
      </svg>
    </div>
  );
}
