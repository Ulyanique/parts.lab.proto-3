import { BuildError } from "../../errors";
import { num } from "../../expr";
import { applyFillets, autoSeg, evalProfile, revolveGeometry } from "../../geometry";
import type { ClipSpec } from "../../geometry";
import type { RevolveSolid, Scope } from "../../types";

const DEG = Math.PI / 180;

/** Тело вращения: профиль, скругления, ограничение «под ключ», дискретизация. */
export function revolveSolid(spec: RevolveSolid, scope: Scope): ReturnType<typeof revolveGeometry> {
  const { pts, fil } = evalProfile(spec.profile, scope);
  if (pts.length < 2) throw new BuildError("Профиль тела вращения должен содержать не менее двух точек");
  const closed = spec.closed ?? (pts[0][0] > 1e-6 || pts[pts.length - 1][0] > 1e-6);
  const trimmed = closed && isLoopClosed(pts) ? { pts: pts.slice(0, -1), fil: fil.slice(0, -1) } : { pts, fil };
  const rmax = Math.max(...trimmed.pts.map((p) => p[0]));
  const poly = applyFillets(trimmed.pts, trimmed.fil, closed);
  const clip = spec.clip ? clipSpec(spec.clip, scope) : undefined;
  const seg = spec.seg !== undefined ? Math.round(num(spec.seg, scope)) : autoSeg(rmax, 0.015, 56, 160);
  return revolveGeometry(poly, closed, seg, clip);
}

function isLoopClosed(pts: [number, number][]): boolean {
  const a = pts[0],
    b = pts[pts.length - 1];
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
}

function clipSpec(c: NonNullable<RevolveSolid["clip"]>, scope: Scope): ClipSpec {
  return {
    sides: Math.round(num(c.sides, scope)),
    af: num(c.af, scope, "размер под ключ"),
    rot: num(c.rot ?? 0, scope) * DEG,
    perSide: Math.round(num(c.n ?? 14, scope)),
  };
}
