export type Point = { x: Date; y: number };

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/**
 * SVG path ("M…L…") for points in a w×h box: x by time across `xDomain` (default: first..last point),
 * y from yMin (bottom) to yMax (top). A single point becomes a flat line across the box.
 */
export function buildPath(points: Point[], w: number, h: number, yMin: number, yMax: number, xDomain?: [Date, Date]): string {
  if (points.length === 0) return "";
  const yOf = (y: number) => (yMax === yMin ? h / 2 : h - ((y - yMin) / (yMax - yMin)) * h);
  if (points.length === 1) {
    const y = fmt(yOf(points[0].y));
    return `M0,${y}L${w},${y}`;
  }
  const x0 = (xDomain?.[0] ?? points[0].x).getTime();
  const x1 = (xDomain?.[1] ?? points[points.length - 1].x).getTime();
  const span = x1 - x0 || 1;
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${fmt(((p.x.getTime() - x0) / span) * w)},${fmt(yOf(p.y))}`)
    .join("");
}

/** A y-axis range around the values with 5% padding (or ±10% for a flat series); never min === max. */
export function niceRange(values: number[]): [number, number] {
  if (values.length === 0) return [0, 1];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) {
    const pad = Math.max(0.5, Math.abs(min) * 0.1);
    return [min - pad, max + pad];
  }
  const pad = (max - min) * 0.05;
  return [min - pad, max + pad];
}
