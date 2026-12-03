import type * as THREE from "three";
import type { UVMode } from "../../types";

/**
 * Текстурные координаты. «turned» — развёртка тела вращения (угол по окружности,
 * длина вдоль образующей), «iso» — косая планарная проекция для зернистых материалов.
 */
type VertexAttribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

export function computeUv(p: VertexAttribute, nrm: VertexAttribute, mode: UVMode): Float32Array {
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (mode === "turned") {
      const r = Math.hypot(x, y);
      const w = Math.abs(nrm.getZ(i));
      uv[i * 2] = Math.atan2(y, x) / (2 * Math.PI) + 0.5;
      uv[i * 2 + 1] = z * (1 - w) + r * w;
    } else {
      uv[i * 2] = x + 0.37 * z;
      uv[i * 2 + 1] = y - 0.53 * z;
    }
  }
  return uv;
}
