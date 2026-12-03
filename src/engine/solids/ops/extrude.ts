import { ev, num } from "../../expr";
import { extrudeGeometry } from "../../geometry";
import type { V2 } from "../../geometry";
import type { ExtrudeSolid, Scope } from "../../types";

/** Тело, выдавленное по контуру. */
export function extrudeSolid(spec: ExtrudeSolid, scope: Scope): ReturnType<typeof extrudeGeometry> {
  return extrudeGeometry({
    shape: spec.shape ?? "rect",
    w: num(spec.w, scope),
    h: num(spec.h, scope),
    radius: spec.radius !== undefined ? num(spec.radius, scope) : 0,
    points: spec.points ? (ev(spec.points, scope) as V2[]) : undefined,
    depth: num(spec.depth, scope),
    bevel: spec.bevel !== undefined ? num(spec.bevel, scope) : 0,
  });
}
