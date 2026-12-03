import type { ClipSpec } from "../types";

export interface RevolveColumns {
  thetas: number[];
  /** Предельный радиус в каждом направлении (Infinity — без ограничения). */
  radii: number[];
}

/** Углы и предельные радиусы сечений тела вращения (равномерно или по граням многоугольника). */
export function revolveColumns(nTheta: number, clip?: ClipSpec): RevolveColumns {
  const thetas: number[] = [];
  const radii: number[] = [];
  if (!clip) {
    for (let i = 0; i < nTheta; i++) {
      thetas.push((2 * Math.PI * i) / nTheta);
      radii.push(Infinity);
    }
    return { thetas, radii };
  }
  const N = clip.sides;
  const a = clip.af / 2;
  const half = Math.PI / N;
  const xm = a * Math.tan(half);
  for (let s = 0; s < N; s++) {
    const psi = clip.rot + (2 * Math.PI * s) / N;
    for (let t = 0; t < clip.perSide; t++) {
      const x = -xm + (2 * xm * t) / clip.perSide;
      const phi = Math.atan(x / a);
      thetas.push(psi + phi);
      radii.push(a / Math.cos(phi));
    }
  }
  return { thetas, radii };
}
