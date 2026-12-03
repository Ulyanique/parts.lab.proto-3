import type * as THREE from "three";
import { ev, num } from "../../expr";
import { boxGeometry, sphereGeometry } from "../../geometry";
import type { BoxSolid, Scope, SphereSolid } from "../../types";

export function sphereSolid(spec: SphereSolid, scope: Scope): THREE.BufferGeometry {
  return sphereGeometry(num(spec.r, scope, "радиус"), spec.seg ?? 40);
}

export function boxSolid(spec: BoxSolid, scope: Scope): THREE.BufferGeometry {
  const s = ev(spec.size, scope) as number[];
  return boxGeometry(s[0], s[1], s[2]);
}
