import authoredSvg from "../../../docs/tracks/Italia1.svg";
import normalSvg from "../../../docs/tracks/Italia1_traektory.svg";
import pitSvg from "../../../docs/tracks/Italia1_pit.svg";
import curbSvg from "../../../docs/tracks/Italia1_curb.svg";
import { samplePath } from "./svg-path";

const pathOf = (svg: string, label: string) => {
  const paths = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"[^>]*\/?\s*>/g)];
  if (paths.length !== 1) throw new Error(`${label} must contain one route`);
  return paths[0][1];
};
const widthOf = (svg: string) => {
  const width = Number(svg.match(/stroke-width:\s*([\d.]+)/)?.[1]);
  if (!(width > 0)) throw new Error("Missing authored stroke width");
  return width;
};
const viewBox = authoredSvg
  .match(/viewBox="([^"]+)"/)?.[1]
  .split(/[\s,]+/)
  .map(Number);
if (!viewBox || viewBox.length !== 4 || viewBox[0] !== 0 || viewBox[1] !== 0)
  throw new Error("Unsupported Italia1.svg viewBox");
for (const svg of [normalSvg, pitSvg, curbSvg])
  if (svg.match(/viewBox="([^"]+)"/)?.[1] !== viewBox.join(" "))
    throw new Error("Track layers must share the viewBox");
export const authoredPath = pathOf(authoredSvg, "Italia1.svg");
export const authoredStrokeWidth = widthOf(authoredSvg);
export const trackScale = 1000 / viewBox[2];
export const trackTransform = `scale(${trackScale})`;
export const normalizedStrokeWidth = authoredStrokeWidth * trackScale;
export const authoredPoints = samplePath(authoredPath, trackScale);
export const normalPath = pathOf(normalSvg, "Italia1_traektory.svg");
export const normalPoints = samplePath(normalPath, trackScale);
const polylinesOf = (svg: string) =>
  [...svg.matchAll(/<polyline\b[^>]*\bpoints="([^"]+)"[^>]*\/?\s*>/g)].map(
    (m) => m[1],
  );
const pointsOf = (value: string) => {
  const n = value
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (n.length < 4 || n.length % 2 || n.some((v) => !Number.isFinite(v)))
    throw new Error("Invalid authored polyline");
  return Array.from({ length: n.length / 2 }, (_, i) => ({
    x: n[i * 2] * trackScale,
    y: n[i * 2 + 1] * trackScale,
  }));
};
const pits = polylinesOf(pitSvg);
if (pits.length !== 1)
  throw new Error("Italia1_pit.svg must contain one polyline");
export const authoredPitPoints = pits[0];
export const authoredPitVertices = pointsOf(authoredPitPoints);
export const authoredPitWidth = widthOf(pitSvg);
export const authoredCurbWidth = widthOf(curbSvg);
export const authoredCurbs = polylinesOf(curbSvg).map((points, i) => ({
  name: `author-curb-${i + 1}`,
  points,
}));
if (!authoredCurbs.length) throw new Error("Italia1_curb.svg has no curbs");
