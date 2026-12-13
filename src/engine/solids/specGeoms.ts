import type * as THREE from "three";
import { ev, num } from "../expr";
import { assignSurface, type SurfaceProcess, type SurfaceRules } from "../geometry";
import type { BuildDeps, Scope, SolidSpec } from "../types";
import { arrayGeometries } from "./arrays";
import { baseGeom } from "./baseGeom";
import { applyTransform } from "./transforms";

const ORIGIN = [0, 0, 0];

/**
 * Геометрии тела с учётом условия `if`, положения `pos`/`rot` и массива `array`.
 * Пустой массив означает, что тело отключено условием.
 */
export function specGeoms(spec: SolidSpec, scope: Scope, deps: BuildDeps): THREE.BufferGeometry[] {
  if (spec.if !== undefined && !ev(spec.if, scope)) return [];
  const g = baseGeom(spec, scope, deps);
  markSurface(g, spec, scope);
  if (spec.pos || spec.rot) {
    applyTransform(g, spec.pos ? (ev(spec.pos, scope) as number[]) : ORIGIN, spec.rot ? (ev(spec.rot, scope) as number[]) : ORIGIN);
  }
  return spec.array ? arrayGeometries(g, spec.array, scope) : [g];
}

/** Процесс поверхности по умолчанию для операции, если в описании он не задан. */
const DEFAULT_PROCESS: Record<Exclude<SolidSpec["op"], "csg">, SurfaceProcess> = {
  revolve: "turned",
  thread: "rolled",
  sphere: "polished",
  box: "drawn",
  extrude: "drawn",
};

/**
 * Метки процессов ставятся в собственных координатах тела — до `pos`/`rot`, — чтобы торцы
 * и боковые грани определялись относительно его оси. Результат csg сохраняет метки операндов,
 * если у самой операции `surface` не задан.
 */
function markSurface(g: THREE.BufferGeometry, spec: SolidSpec, scope: Scope): void {
  const rules: SurfaceRules | undefined = typeof spec.surface === "string" ? { all: spec.surface } : spec.surface;
  const clipApothem = spec.op === "revolve" && spec.clip ? num(spec.clip.af, scope) / 2 : undefined;
  assignSurface(g, { fallback: spec.op === "csg" ? "turned" : DEFAULT_PROCESS[spec.op], rules, clipApothem });
}
