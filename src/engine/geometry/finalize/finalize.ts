import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { UVMode } from "../../types";
import { dropDegenerate } from "../topology/degenerate";
import { weld, WELD_TOLERANCE } from "../topology/weld";
import { computeUv } from "./uv";

/**
 * Подготовка сетки к рендеру и экспорту: сглаженные нормали с порогом излома,
 * текстурные координаты, сварка совпадающих вершин, габариты.
 */
export function finalizeGeometry(raw: THREE.BufferGeometry, creaseDeg = 28, uvMode: UVMode = "turned"): THREE.BufferGeometry {
  let g = raw.index ? raw.toNonIndexed() : raw.clone();
  g = toCreasedNormals(g, (creaseDeg * Math.PI) / 180);
  g.setAttribute("uv", new THREE.BufferAttribute(computeUv(g.getAttribute("position"), g.getAttribute("normal"), uvMode), 2));
  g = dropDegenerate(weld(g, WELD_TOLERANCE));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
