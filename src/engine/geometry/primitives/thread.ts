import * as THREE from "three";
import { rawFromIndexed } from "../topology/clean";
import type { V2 } from "../types";
import { capLoops } from "./threadCaps";
import { threadBoundaryLoops, threadIndices, threadPositions, threadRows } from "./threadGrid";

export interface ThreadOptions {
  /** Профиль витка: [фаза (0…P), радиус]. */
  profile: V2[];
  pitch: number;
  z0: number;
  z1: number;
  nTheta: number;
  left?: boolean;
}

/**
 * Винтовая резьба как единая поверхность: сетка (θ, k), где строки привязаны
 * к фазам профиля, а каждый столбец смещён на P·θ/2π. Это воспроизводит профиль
 * витка (ISO 68-1) без «ступенек». Торцы замыкаются веерами на оси.
 */
export function threadGeometry(opts: ThreadOptions): THREE.BufferGeometry {
  const { profile, pitch: P, z0, z1, nTheta: N } = opts;
  const m = profile.length;
  const { K, rowZ, rowR } = threadRows(profile, P, z0, z1);
  const loops = threadBoundaryLoops(N, K, m);
  const pos = new Float32Array((N * K + loops.length) * 3);
  pos.set(threadPositions(N, K, rowR, rowZ, P, opts.left === true));
  const surface = threadIndices(N, K, m);
  const index = new Uint32Array(surface.length + loops.reduce((s, l) => s + l.length * 3, 0));
  index.set(surface);
  capLoops(pos, index, loops, surface.length);
  // Все вершины винтовой сетки различны, поэтому сварка не нужна.
  return rawFromIndexed(pos, index, { weld: false });
}
