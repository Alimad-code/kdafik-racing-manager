import {
  authoredPoints,
  normalizedStrokeWidth,
  normalPoints,
  authoredPitVertices,
} from "./track-layout";
export type Point = { x: number; y: number };
export const ROAD_HALF_WIDTH = normalizedStrokeWidth / 2;
export const CAR_RADIUS = 6.5;
export const PROMINENT_CAR_RADIUS = 7.5;
// Marker size is visual; the user explicitly allows overlapping marker circles.
export const CAN_OVERTAKE = true;
export const smooth = (t: number) => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};
const wrap = (s: number, length: number) => ((s % length) + length) % length;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const asPath = (points: Point[]) =>
  points
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(3)} ${p.y.toFixed(3)}`)
    .join(" ");
function polyline(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + dist(points[i - 1], points[i]));
  const length = lengths.at(-1)!;
  const at = (s: number) => {
    const d = clamp(s, 0, length);
    let lo = 0,
      hi = lengths.length - 1;
    while (lo + 1 < hi) {
      const m = (lo + hi) >> 1;
      if (lengths[m] <= d) lo = m;
      else hi = m;
    }
    const t = (d - lengths[lo]) / (lengths[hi] - lengths[lo] || 1);
    return {
      x: points[lo].x + (points[hi].x - points[lo].x) * t,
      y: points[lo].y + (points[hi].y - points[lo].y) * t,
    };
  };
  const nearest = (p: Point, expected?: number, closed = true) => {
    let best = Infinity,
      result = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i],
        b = points[i + 1],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const t = clamp(
        ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
        0,
        1,
      );
      let s = lengths[i] + t * (lengths[i + 1] - lengths[i]);
      if (expected !== undefined && closed)
        s += Math.round((expected - s) / length) * length;
      if (expected !== undefined && Math.abs(s - expected) > 100) continue;
      const error = (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2;
      if (error < best) {
        best = error;
        result = s;
      }
    }
    return result;
  };
  return { points, lengths, length, at, nearest };
}
const road = polyline(authoredPoints),
  normal = polyline(normalPoints);
const finish = { x: 650, y: 497 };
const normalOrigin = normal.nearest(finish);
export const TRACK_LENGTH = normal.length;
export const racingPoint = (s: number) =>
  normal.at(wrap(s + normalOrigin, TRACK_LENGTH));
const roadOrigin = road.nearest(racingPoint(0));
// Match the authored racing line to its road section for grid and passing offsets.
const mappingCount = Math.ceil(TRACK_LENGTH / 2);
const roadMap: number[] = [];
for (let i = 0; i <= mappingCount; i++) {
  const s = (i / mappingCount) * TRACK_LENGTH,
    expected = roadOrigin + (s / TRACK_LENGTH) * road.length;
  const projected = road.nearest(racingPoint(s), expected);
  roadMap.push(Math.max(roadMap.at(-1) ?? roadOrigin, projected));
}
roadMap[0] = roadOrigin;
roadMap[mappingCount] = roadOrigin + road.length;
// Spread a projection jump over nearby samples at a tight chicane. This only
// regularizes the fighting lanes; ordinary driving stays on the authored line.
const maxRoadStep = (TRACK_LENGTH / mappingCount) * 2;
for (let i = 1; i < mappingCount; i++)
  roadMap[i] = Math.min(roadMap[i], roadMap[i - 1] + maxRoadStep);
for (let i = mappingCount - 1; i > 0; i--)
  roadMap[i] = Math.max(roadMap[i], roadMap[i + 1] - maxRoadStep);
const roadDistanceAt = (s: number) => {
  const v = (wrap(s, TRACK_LENGTH) * mappingCount) / TRACK_LENGTH,
    i = Math.floor(v),
    t = v - i;
  return roadMap[i] + (roadMap[i + 1] - roadMap[i]) * t;
};
export const centerAt = (s: number) =>
  road.at(wrap(roadDistanceAt(s), road.length));
function roadFrame(d: number) {
  const p = road.at(wrap(d, road.length)),
    a = road.at(wrap(d - 1, road.length)),
    b = road.at(wrap(d + 1, road.length)),
    n = dist(a, b) || 1;
  const tx = (b.x - a.x) / n,
    ty = (b.y - a.y) / n;
  return { ...p, tx, ty, nx: -ty, ny: tx };
}
export const frameAt = (s: number) => roadFrame(roadDistanceAt(s));
export const offsetPoint = (s: number, offset: number) => {
  const p = frameAt(s);
  return { ...p, x: p.x + p.nx * offset, y: p.y + p.ny * offset, offset };
};
const signedOffset = (s: number, p: Point) => {
  const f = frameAt(s);
  return (p.x - f.x) * f.nx + (p.y - f.y) * f.ny;
};
export const racingOffset = (s: number) => signedOffset(s, racingPoint(s));
const angleAt = (s: number) => {
  const d = roadDistanceAt(s),
    a = roadFrame(d - 0.25),
    b = roadFrame(d + 0.25);
  return Math.atan2(a.tx * b.ty - a.ty * b.tx, a.tx * b.tx + a.ty * b.ty);
};
export const roadPoint = (s: number, lateral = 0) => {
  const base = racingPoint(s),
    f = frameAt(s);
  return {
    ...f,
    x: base.x + f.nx * lateral,
    y: base.y + f.ny * lateral,
    offset: racingOffset(s) + lateral,
  };
};
export type MotionState = {
  distance: number;
  gridDistance: number;
  gridLane: number;
  laneSide: number;
  laneBlend: number;
};
export function driverPoint(d: MotionState) {
  const s = d.distance,
    f = frameAt(s),
    normalPoint = racingPoint(s);
  const grid = 1 - smooth(Math.max(0, s - d.gridDistance) / 130);
  const slot = offsetPoint(s, d.gridLane);
  const base = {
    x: normalPoint.x + (slot.x - normalPoint.x) * grid,
    y: normalPoint.y + (slot.y - normalPoint.y) * grid,
  };
  // Only the attacker leaves the authored line, by at most 3.5 map units.
  // A small curb overlap is allowed; marker radius does not constrain the lane.
  const blend = clamp(d.laneBlend, 0, 1);
  const side = d.laneSide || 1;
  const room = ROAD_HALF_WIDTH + 1.8 - side * signedOffset(s, normalPoint);
  const lateral = side * Math.max(0.5, Math.min(3.5, room)) * blend;
  const p = { x: base.x + f.nx * lateral, y: base.y + f.ny * lateral };
  return {
    ...f,
    ...p,
    offset: signedOffset(s, p),
    route: blend > 0 ? "battle" : grid > 0 ? "grid" : "racing",
  };
}
export function passingSide(s: number) {
  // Choose the side with more room over the coming part of the pass.
  const average = [0, 15, 30, 45, 60].reduce(
    (v, ds) => v + racingOffset(s + ds),
    0,
  );
  return average > 0 ? -1 : average < 0 ? 1 : Math.sign(angleAt(s + 15)) || -1;
}
export const gridSlots = Array.from({ length: 20 }, (_, i) => ({
  distance: -(8 + Math.floor(i / 2) * 21 + (i % 2) * 10.5),
  lateral: (i % 2 === 0 ? -1 : 1) * ROAD_HALF_WIDTH * 0.48,
}));
export const startFrame = frameAt(0);
const nearestRace = (p: Point) =>
  wrap(normal.nearest(p) - normalOrigin, TRACK_LENGTH);
const first = authoredPitVertices[0],
  last = authoredPitVertices.at(-1)!;
const entryS = nearestRace(first),
  exitS = nearestRace(last),
  entry = racingPoint(entryS),
  exit = racingPoint(exitS);
const lane = polyline([entry, ...authoredPitVertices, exit]);
const visibleLane = polyline(authoredPitVertices);
export const pitGeometry = {
  ...lane,
  d: asPath(authoredPitVertices),
  entryS,
  exitS,
  bypass: wrap(exitS - entryS, TRACK_LENGTH),
  serviceDistance: dist(entry, first) + visibleLane.length * 0.55,
};
