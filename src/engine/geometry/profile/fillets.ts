import type { V2 } from "../types";

/**
 * Скругление углов ломаной дугами заданного радиуса. Радиус ограничивается
 * половиной длины соседних рёбер, чтобы соседние скругления не перекрывались.
 */
export function applyFillets(pts: V2[], fil: number[], closed: boolean): V2[] {
  const n = pts.length;
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const f = fil[i];
    const isEnd = !closed && (i === 0 || i === n - 1);
    if (!f || f <= 0 || isEnd) {
      out.push(pts[i]);
      continue;
    }
    const arc = filletArc(pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], f);
    if (arc) out.push(...arc);
    else out.push(pts[i]);
  }
  return out;
}

function filletArc(A: V2, B: V2, C: V2, f: number): V2[] | null {
  let ux = A[0] - B[0],
    uy = A[1] - B[1],
    vx = C[0] - B[0],
    vy = C[1] - B[1];
  const lu = Math.hypot(ux, uy),
    lv = Math.hypot(vx, vy);
  if (lu < 1e-9 || lv < 1e-9) return null;
  ux /= lu;
  uy /= lu;
  vx /= lv;
  vy /= lv;
  const th = Math.acos(Math.min(1, Math.max(-1, ux * vx + uy * vy)));
  if (th > Math.PI - 1e-3 || th < 1e-3) return null;

  let t = f / Math.tan(th / 2);
  const tmax = 0.5 * Math.min(lu, lv);
  let ff = f;
  if (t > tmax) {
    t = tmax;
    ff = t * Math.tan(th / 2);
  }
  const T1: V2 = [B[0] + ux * t, B[1] + uy * t];
  const T2: V2 = [B[0] + vx * t, B[1] + vy * t];
  let bx = ux + vx,
    by = uy + vy;
  const bl = Math.hypot(bx, by);
  bx /= bl;
  by /= bl;
  const d = ff / Math.sin(th / 2);
  const O: V2 = [B[0] + bx * d, B[1] + by * d];
  const a1 = Math.atan2(T1[1] - O[1], T1[0] - O[0]);
  const a2 = Math.atan2(T2[1] - O[1], T2[0] - O[0]);
  let delta = a2 - a1;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil(Math.abs(delta) / (Math.PI / 10)));
  const out: V2[] = [];
  for (let s = 0; s <= steps; s++) {
    const a = a1 + (delta * s) / steps;
    out.push([O[0] + ff * Math.cos(a), O[1] + ff * Math.sin(a)]);
  }
  return out;
}
