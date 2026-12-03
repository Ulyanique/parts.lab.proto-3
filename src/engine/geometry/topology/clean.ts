import * as THREE from "three";
import { dropDegenerate } from "./degenerate";
import { orientOutward } from "./orient";
import { weld, WELD_TOLERANCE } from "./weld";

export { WELD_TOLERANCE } from "./weld";

export interface RawOptions {
  /**
   * Сваривать ли вершины. Для сеток, где все вершины заведомо различны
   * (например, винтовая резьба), сварка не нужна и только тратит время.
   */
  weld?: boolean;
}

/** Сетка из позиций и индексов: сварка вершин и очистка. */
export function rawFromIndexed(pos: ArrayLike<number>, index: ArrayLike<number>, options: RawOptions = {}): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos instanceof Float32Array ? pos : new Float32Array(pos), 3));
  g.setIndex(new THREE.BufferAttribute(index instanceof Uint32Array ? index : Uint32Array.from(index), 1));
  return options.weld === false ? orientOutward(dropDegenerate(g)) : cleanRaw(g);
}

/**
 * Очистка сетки, построенной по сетке (тела вращения, выдавливание):
 * сварка вершин, удаление вырожденных треугольников и ориентация наружу.
 * Результат замкнут, если исходная сетка была замкнутой.
 */
export function cleanRaw(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return orientOutward(dropDegenerate(weld(g, WELD_TOLERANCE)));
}

/**
 * Очистка результата булевой операции: ядро уже вернуло замкнутую сетку
 * без совпадающих вершин, поэтому сварка не нужна (и нежелательна).
 */
export function cleanBooleanResult(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return orientOutward(dropDegenerate(g));
}
