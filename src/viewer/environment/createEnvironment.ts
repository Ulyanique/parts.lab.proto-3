import * as THREE from "three";
import { disposeObject } from "../core/disposeObject";
import { buildStudio } from "./studio";

/** Минимум от PMREMGenerator, нужный для запекания (подменяется в тестах). */
export interface PmremLike {
  fromScene(scene: THREE.Scene, sigma?: number): THREE.WebGLRenderTarget;
  dispose(): void;
}

/**
 * Карта окружения, запечённая из студийной сцены.
 *
 * Возвращается **весь** render target: `.texture` — это его часть, и освобождать нужно
 * `target.dispose()`, иначе GPU-буфер остаётся. Временная студия и генератор освобождаются
 * в `finally` — в том числе при ошибке запекания (рекомендация proto-4 076786f).
 */
export function createEnvironment(
  renderer: THREE.WebGLRenderer,
  makePmrem: (r: THREE.WebGLRenderer) => PmremLike = (r) => new THREE.PMREMGenerator(r),
): THREE.WebGLRenderTarget {
  const studio = buildStudio();
  const pmrem = makePmrem(renderer);
  try {
    return pmrem.fromScene(studio, 0.015);
  } finally {
    pmrem.dispose();
    disposeObject(studio);
  }
}
