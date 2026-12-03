import * as THREE from "three";
import { cleanRaw } from "../topology/clean";

/** Параллелепипед с центром в начале координат. */
export function boxGeometry(sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  return cleanRaw(g);
}
