import * as THREE from "three";
import { rawFromIndexed } from "../topology/clean";
import type { ClipSpec, V2 } from "../types";
import { clipProfile } from "./clipProfile";
import { revolveColumns } from "./columns";
import { revolveIndices, writeColumn } from "./revolveGrid";

/**
 * Тело вращения по профилю (r, z). Профиль либо касается оси вращения (открытый),
 * либо замкнут. Ограничение `clip` вписывает тело в правильный многоугольник.
 */
export function revolveGeometry(pts: V2[], closed: boolean, nTheta: number, clip?: ClipSpec): THREE.BufferGeometry {
  const { thetas, radii } = revolveColumns(nTheta, clip);
  const cols = thetas.length;
  const n = pts.length;
  const rows = clip ? (closed ? 2 * n : 2 * n - 1) : n;
  const pos = new Float32Array(cols * rows * 3);
  for (let c = 0; c < cols; c++) {
    const rowPts = clip ? clipProfile(pts, radii[c], closed) : pts;
    writeColumn(pos, c, rows, rowPts, thetas[c]);
  }
  return rawFromIndexed(pos, revolveIndices(cols, rows, closed));
}
