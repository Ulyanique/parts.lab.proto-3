import type * as THREE from "three";
import type { BooleanKernel, BooleanMode } from "./types";

/** Булева операция над телами: вычитание, пересечение или объединение. */
export function csgGeometry(
  mode: BooleanMode,
  a: THREE.BufferGeometry,
  bs: readonly THREE.BufferGeometry[],
  kernel: BooleanKernel
): THREE.BufferGeometry {
  if (bs.length === 0) return a;
  if (mode === "subtract") return kernel.subtract(a, bs);
  if (mode === "intersect") return kernel.intersect(a, bs);
  return kernel.union(a, bs);
}
