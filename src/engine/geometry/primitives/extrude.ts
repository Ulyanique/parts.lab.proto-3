import * as THREE from "three";
import { cleanRaw } from "../topology/clean";
import type { V2 } from "../types";
import { extrudeShape } from "./extrudeShape";

export interface ExtrudeOptions {
  shape: "rect" | "stadium" | "poly";
  w: number;
  h: number;
  radius?: number;
  points?: V2[];
  depth: number;
  bevel: number;
}

/** Тело, выдавленное по контуру вдоль Z, с фаской по краям. */
export function extrudeGeometry(opts: ExtrudeOptions): THREE.BufferGeometry {
  const { w, h, depth, bevel } = opts;
  const s = extrudeShape(opts);
  const bt = Math.min(bevel, depth / 2.5, Math.min(w, h) / 2.5);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: depth - 2 * bt,
    bevelEnabled: bt > 0,
    bevelThickness: bt,
    bevelSize: bt,
    bevelOffset: -bt,
    bevelSegments: bt > 0 ? 3 : 0,
    curveSegments: 28,
    steps: 1,
  });
  g.translate(0, 0, bt);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g.clearGroups();
  return cleanRaw(g);
}
