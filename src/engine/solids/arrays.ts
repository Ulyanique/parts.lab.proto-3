import * as THREE from "three";
import { ev, num } from "../expr";
import { copySurfaceTags } from "../geometry";
import type { ArraySpec, AxisName, Scope } from "../types";

const DEG = Math.PI / 180;

export function axisVector(axis: AxisName | undefined): THREE.Vector3 {
  if (axis === "x") return new THREE.Vector3(1, 0, 0);
  if (axis === "y") return new THREE.Vector3(0, 1, 0);
  return new THREE.Vector3(0, 0, 1);
}

/** Начальный угол и шаг кругового массива в градусах. */
export function polarAngles(spec: ArraySpec, count: number, scope: Scope): { start: number; step: number } {
  const start = spec.start !== undefined ? num(spec.start, scope) : 0;
  const step = spec.step !== undefined ? num(spec.step, scope) : 360 / count;
  return { start, step };
}

/** Шаг линейного массива. */
export function linearStep(spec: ArraySpec, scope: Scope): number[] {
  return ev(spec.step, scope) as number[];
}

/** Копии геометрии по линейному или круговому массиву. */
export function arrayGeometries(g: THREE.BufferGeometry, arr: ArraySpec, scope: Scope): THREE.BufferGeometry[] {
  const count = Math.round(num(arr.count, scope, "число элементов"));
  const out: THREE.BufferGeometry[] = [];
  if (arr.type === "linear") {
    const st = linearStep(arr, scope);
    for (let i = 0; i < count; i++) out.push(copySurfaceTags(g, g.clone()).translate(st[0] * i, st[1] * i, st[2] * i));
    return out;
  }
  const { start, step } = polarAngles(arr, count, scope);
  const axis = axisVector(arr.axis);
  for (let i = 0; i < count; i++) {
    const c = copySurfaceTags(g, g.clone());
    c.applyMatrix4(new THREE.Matrix4().makeRotationAxis(axis, (start + step * i) * DEG));
    out.push(c);
  }
  return out;
}
