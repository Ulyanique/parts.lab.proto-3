import type * as THREE from "three";
import { surfaceCode, type SurfaceProcess } from "./process";
import { setSurfaceTags, surfaceTags, triangleCount } from "./tags";

/**
 * Процессы для частей тела. Класс треугольника определяется по нормали в собственных
 * координатах тела (ось вращения — Z), то есть до переноса и поворота:
 * - `end` — торцы, |nz| ≥ 0,95;
 * - `side` — цилиндрические и боковые поверхности, |nz| ≤ 0,05;
 * - `chamfer` — всё между ними: фаски, конусы, торы;
 * - `clip` — грани «под ключ» тела вращения (плоскости на расстоянии s/2 от оси).
 * Не указанный класс получает `all`, затем прежнюю метку, затем процесс операции по умолчанию.
 */
export interface SurfaceRules {
  all?: SurfaceProcess;
  end?: SurfaceProcess;
  side?: SurfaceProcess;
  chamfer?: SurfaceProcess;
  clip?: SurfaceProcess;
}

export interface AssignOptions {
  /** Процесс операции по умолчанию (точение для тела вращения, накатывание для резьбы…). */
  fallback: SurfaceProcess;
  rules?: SurfaceRules;
  /** Половина размера «под ключ», если тело вращения ограничено многогранником. */
  clipApothem?: number;
}

const END = 0.95;
const SIDE = 0.05;

/** Размечает треугольники геометрии кодами процессов. */
export function assignSurface(g: THREE.BufferGeometry, opts: AssignOptions): void {
  const prev = surfaceTags(g);
  const rules = opts.rules;
  if (prev && !rules) return;
  const n = triangleCount(g);
  const tags = new Uint8Array(n);
  const pos = g.getAttribute("position");
  const idx = g.index?.array;
  const code = (p: SurfaceProcess | undefined) => (p ? surfaceCode(p) : 0);
  const fallback = surfaceCode(opts.fallback);
  const byClass = {
    end: code(rules?.end ?? rules?.all),
    side: code(rules?.side ?? rules?.all),
    chamfer: code(rules?.chamfer ?? rules?.all),
    clip: surfaceCode(rules?.clip ?? "trimmed"),
  };
  const ap = opts.clipApothem;
  const tol = ap !== undefined ? 1e-3 * Math.max(1, ap) : 0;
  for (let t = 0; t < n; t++) {
    const a = idx ? idx[3 * t] : 3 * t,
      b = idx ? idx[3 * t + 1] : 3 * t + 1,
      c = idx ? idx[3 * t + 2] : 3 * t + 2;
    const ax = pos.getX(a),
      ay = pos.getY(a),
      az = pos.getZ(a);
    const ux = pos.getX(b) - ax,
      uy = pos.getY(b) - ay,
      uz = pos.getZ(b) - az;
    const vx = pos.getX(c) - ax,
      vy = pos.getY(c) - ay,
      vz = pos.getZ(c) - az;
    const nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const z = Math.abs(nz) / len;
    let cls: keyof typeof byClass;
    if (ap !== undefined && z < 1e-3) {
      const cx = (ax + pos.getX(b) + pos.getX(c)) / 3,
        cy = (ay + pos.getY(b) + pos.getY(c)) / 3;
      const h = Math.hypot(nx, ny) || 1;
      cls = Math.abs((cx * nx + cy * ny) / h - ap) < tol ? "clip" : "side";
    } else cls = z >= END ? "end" : z <= SIDE ? "side" : "chamfer";
    tags[t] = byClass[cls] || prev?.[t] || fallback;
  }
  setSurfaceTags(g, tags);
}
