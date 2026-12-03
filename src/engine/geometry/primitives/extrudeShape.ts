import * as THREE from "three";
import type { V2 } from "../types";

export interface ExtrudeShapeOptions {
  shape: "rect" | "stadium" | "poly";
  w: number;
  h: number;
  radius?: number;
  points?: V2[];
}

/** Плоский контур для выдавливания: прямоугольник со скруглениями, «стадион» или многоугольник. */
export function extrudeShape(opts: ExtrudeShapeOptions): THREE.Shape {
  const s = new THREE.Shape();
  if (opts.shape === "stadium") stadium(s, opts.w, opts.h);
  else if (opts.shape === "poly" && opts.points) opts.points.forEach((p, i) => (i === 0 ? s.moveTo(p[0], p[1]) : s.lineTo(p[0], p[1])));
  else roundedRect(s, opts.w, opts.h, opts.radius ?? 0);
  return s;
}

function stadium(s: THREE.Shape, w: number, h: number): void {
  const r = h / 2;
  const L = w / 2 - r;
  s.moveTo(-L, -r);
  s.lineTo(L, -r);
  s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-L, r);
  s.absarc(-L, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
}

function roundedRect(s: THREE.Shape, w: number, h: number, radius: number): void {
  const r = Math.min(radius, w / 2, h / 2);
  const x = -w / 2,
    y = -h / 2;
  if (r <= 0) {
    s.moveTo(x, y);
    s.lineTo(x + w, y);
    s.lineTo(x + w, y + h);
    s.lineTo(x, y + h);
  } else {
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, (3 * Math.PI) / 2, false);
  }
  s.closePath();
}
