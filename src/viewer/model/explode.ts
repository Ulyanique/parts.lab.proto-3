import type * as THREE from "three";

type Vector3Like = { x: number; y: number; z: number };

function explodeVector(o: THREE.Object3D): number[] | undefined {
  const e = o.userData.explode as number[] | undefined;
  return e && (e[0] !== 0 || e[1] !== 0 || e[2] !== 0) ? e : undefined;
}

/** Разнесение компонентов сборки: смещение каждого узла на его вектор `explode`, умноженный на t. */
export function applyExplode(model: THREE.Object3D, t: number): void {
  model.traverse((o) => {
    const e = explodeVector(o);
    if (!e) return;
    if (!o.userData.base) o.userData.base = o.position.clone();
    const b = o.userData.base as Vector3Like;
    o.position.set(b.x + e[0] * t, b.y + e[1] * t, b.z + e[2] * t);
  });
}

/** Есть ли в модели компоненты с разнесением. */
export function hasExplode(model: THREE.Object3D): boolean {
  let found = false;
  model.traverse((o) => {
    if (explodeVector(o)) found = true;
  });
  return found;
}
