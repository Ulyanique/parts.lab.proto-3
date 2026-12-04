import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { UVMode } from "../../types";
import { surfaceTags } from "../surface/tags";
import { dropDegenerate } from "../topology/degenerate";
import { weld, WELD_TOLERANCE } from "../topology/weld";
import { computeUv } from "./uv";

/**
 * Подготовка сетки к рендеру и экспорту: сглаженные нормали с порогом излома,
 * текстурные координаты, коды технологических процессов (атрибут `surface`, по вершинам),
 * сварка совпадающих вершин, габариты. Вершины на границе процессов не свариваются.
 */
export function finalizeGeometry(raw: THREE.BufferGeometry, creaseDeg = 28, uvMode: UVMode = "turned"): THREE.BufferGeometry {
  let g = raw.index ? raw.toNonIndexed() : raw.clone();
  g.setAttribute("surface", new THREE.BufferAttribute(vertexCodes(surfaceTags(raw), g.getAttribute("position").count), 1));
  g = toCreasedNormals(g, (creaseDeg * Math.PI) / 180);
  g.setAttribute("uv", new THREE.BufferAttribute(computeUv(g.getAttribute("position"), g.getAttribute("normal"), uvMode), 2));
  g = dropDegenerate(weld(g, WELD_TOLERANCE));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** Код процесса треугольника → всем трём его вершинам неиндексированной сетки. */
function vertexCodes(tags: Uint8Array | undefined, vertexCount: number): Uint8Array {
  const out = new Uint8Array(vertexCount);
  if (tags) for (let v = 0; v < vertexCount; v++) out[v] = tags[(v / 3) | 0] ?? 0;
  return out;
}
