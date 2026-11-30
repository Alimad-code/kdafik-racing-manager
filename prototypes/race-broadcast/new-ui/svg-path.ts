export type Point = { x: number; y: number };

// Samples only the commands used by the Illustrator file. Unsupported commands
// fail explicitly instead of silently changing the authored geometry.
export function samplePath(d: string, scale: number): Point[] {
  const tokens =
    d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g) ?? [];
  const points: Point[] = [];
  let i = 0,
    command = "",
    current = { x: 0, y: 0 },
    start = { ...current };
  const number = () => {
    const token = tokens[i++];
    if (token === undefined || !Number.isFinite(Number(token)))
      throw new Error("Invalid SVG path number");
    return Number(token);
  };
  const push = (p: Point) => {
    const normalized = { x: p.x * scale, y: p.y * scale };
    const previous = points.at(-1);
    if (
      !previous ||
      Math.hypot(previous.x - normalized.x, previous.y - normalized.y) > 1e-8
    )
      points.push(normalized);
  };
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    const kind = command.toUpperCase();
    const point = () => ({
      x: number() + (relative ? current.x : 0),
      y: number() + (relative ? current.y : 0),
    });
    if (kind === "Z") {
      current = { ...start };
      push(current);
      command = "";
    } else if (kind === "M") {
      current = point();
      start = { ...current };
      push(current);
      command = relative ? "l" : "L";
    } else if (kind === "L") {
      current = point();
      push(current);
    } else if (kind === "H") {
      current = { ...current, x: number() + (relative ? current.x : 0) };
      push(current);
    } else if (kind === "V") {
      current = { ...current, y: number() + (relative ? current.y : 0) };
      push(current);
    } else if (kind === "C") {
      const a = current,
        b = point(),
        c = point(),
        end = point();
      const polygonLength =
        Math.hypot(b.x - a.x, b.y - a.y) +
        Math.hypot(c.x - b.x, c.y - b.y) +
        Math.hypot(end.x - c.x, end.y - c.y);
      const count = Math.max(8, Math.ceil((polygonLength * scale) / 0.6));
      for (let j = 1; j <= count; j++) {
        const t = j / count,
          u = 1 - t;
        push({
          x:
            u ** 3 * a.x +
            3 * u * u * t * b.x +
            3 * u * t * t * c.x +
            t ** 3 * end.x,
          y:
            u ** 3 * a.y +
            3 * u * u * t * b.y +
            3 * u * t * t * c.y +
            t ** 3 * end.y,
        });
      }
      current = end;
    } else throw new Error(`Unsupported SVG command: ${command}`);
  }
  if (points.length < 3) throw new Error("SVG path must be closed");
  const first = points[0],
    last = points.at(-1)!;
  if (Math.hypot(first.x - last.x, first.y - last.y) > 1e-6)
    throw new Error("SVG path must end at its start");
  return points;
}
