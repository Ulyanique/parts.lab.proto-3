import * as THREE from "three";
import type { V2 } from "../types";
import { revolveGeometry } from "./revolve";

/** Сфера как тело вращения половины окружности. */
export function sphereGeometry(r: number, seg = 40): THREE.BufferGeometry {
  const pts: V2[] = [];
  const n = Math.max(12, Math.round(seg / 2));
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / n;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  pts[0][0] = 0;
  pts[n][0] = 0;
  return revolveGeometry(pts, false, seg);
}
