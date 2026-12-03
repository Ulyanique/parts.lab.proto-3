import type * as THREE from "three";
import { signedVolume } from "./volume";

/**
 * Ориентирует оболочку наружу: если знаковый объём отрицателен, меняет
 * направление обхода всех треугольников.
 */
export function orientOutward(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (signedVolume(g) >= 0) return g;
  const idx = g.index!.array as ArrayLike<number>;
  const out = Array.from(idx);
  for (let i = 0; i < out.length; i += 3) {
    const tmp = out[i + 1];
    out[i + 1] = out[i + 2];
    out[i + 2] = tmp;
  }
  g.setIndex(out);
  return g;
}
