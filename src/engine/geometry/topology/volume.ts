import type * as THREE from "three";

/** Знаковый объём замкнутой сетки (мм³). Отрицателен при ориентации внутрь. */
export function signedVolume(g: THREE.BufferGeometry): number {
  const p = g.getAttribute("position").array as ArrayLike<number>;
  const idx = g.index ? (g.index.array as ArrayLike<number>) : null;
  const nt = idx ? idx.length / 3 : p.length / 9;
  let v = 0;
  for (let t = 0; t < nt; t++) {
    const a = idx ? idx[t * 3] : t * 3;
    const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
    const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
    const ax = p[a * 3],
      ay = p[a * 3 + 1],
      az = p[a * 3 + 2];
    const bx = p[b * 3],
      by = p[b * 3 + 1],
      bz = p[b * 3 + 2];
    const cx = p[c * 3],
      cy = p[c * 3 + 1],
      cz = p[c * 3 + 2];
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
}
