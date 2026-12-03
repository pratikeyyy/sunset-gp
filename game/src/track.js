// The circuit: a closed Catmull-Rom spline through the control points, sampled into a dense
// centreline. Every sample knows its position, heading and distance along the lap, so cars can
// ask "where am I on the track?" and "how far to the next corner?" with a cheap local search.
import { TRACK, TRACK_CONTROL } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const control = TRACK_CONTROL;
  const n = control.length;
  const points = [];
  let dist = 0;
  let prev = null;
  for (let i = 0; i < n; i += 1) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / TRACK.sampleStep));
    for (let s = 0; s < steps; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / steps);
      if (prev !== null) dist += Math.hypot(x - prev[0], y - prev[1]);
      points.push({ x, y, angle: 0, dist });
      prev = [x, y];
    }
  }
  const length = dist;
  const count = points.length;
  for (let i = 0; i < count; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % count];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  // Average spacing between samples, used to turn index steps into metres of track.
  const step = length / count;

  /** Index of the sample nearest (x, y), searched around `hint` first, whole track as fallback. */
  function nearest(x, y, hint) {
    const window = 60;
    let best = -1;
    let bestD = Infinity;
    const scan = (from, to) => {
      for (let i = from; i <= to; i += 1) {
        const idx = ((i % count) + count) % count;
        const p = points[idx];
        const dx = p.x - x;
        const dy = p.y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = idx;
        }
      }
    };
    if (Number.isInteger(hint)) scan(hint - window, hint + window);
    // If the nearest sample is far away (a reset, a shunt), the window missed it: scan all.
    if (best < 0 || bestD > (TRACK.halfWidth + 120) * (TRACK.halfWidth + 120)) {
      bestD = Infinity;
      scan(0, count - 1);
    }
    return { index: best, distSq: bestD, point: points[best] };
  }

  /** The centreline point `ahead` units past distance `d` along the lap (wraps). */
  function pointAt(d, ahead) {
    const target = (((d + ahead) % length) + length) % length;
    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (points[mid].dist < target) lo = mid + 1;
      else hi = mid;
    }
    return points[lo % count];
  }

  /** Signed curvature ahead: how sharply the track bends over the next `ahead` units. */
  function bendAhead(d, ahead) {
    const a = pointAt(d, 10).angle;
    const b = pointAt(d, ahead).angle;
    let diff = b - a;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    return diff;
  }

  return { points, length, count, step, nearest, pointAt, bendAhead };
}
