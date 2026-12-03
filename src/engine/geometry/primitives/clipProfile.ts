import type { V2 } from "../types";

/**
 * Профиль сечения, ограниченный радиусом R: точки за пределом проецируются
 * на границу, а в местах пересечения добавляются точки пересечения.
 * В результате получается ровно 2n точек для замкнутого профиля и 2n−1 для открытого.
 */
export function clipProfile(pts: V2[], R: number, closed: boolean): V2[] {
  const n = pts.length;
  const out: V2[] = [];
  let prev: V2 | null = null;
  const inside = (p: V2) => p[0] <= R + 1e-9;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q: V2 = inside(p) ? p : prev ?? [R, p[1]];
    out.push(q);
    prev = q;
    if (i + 1 < n || closed) {
      const pj = pts[(i + 1) % n];
      if (inside(p) !== inside(pj)) {
        const t = (R - p[0]) / (pj[0] - p[0]);
        const X: V2 = [R, p[1] + t * (pj[1] - p[1])];
        out.push(X);
        prev = X;
      } else out.push(prev);
    }
  }
  return out;
}
