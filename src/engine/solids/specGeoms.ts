import type * as THREE from "three";
import { ev } from "../expr";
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
  if (spec.pos || spec.rot) {
    applyTransform(g, spec.pos ? (ev(spec.pos, scope) as number[]) : ORIGIN, spec.rot ? (ev(spec.rot, scope) as number[]) : ORIGIN);
  }
  return spec.array ? arrayGeometries(g, spec.array, scope) : [g];
}
