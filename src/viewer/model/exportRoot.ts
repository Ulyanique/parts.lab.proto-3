import type * as THREE from "three";

/**
 * Клон модели в собранном состоянии (разнесение временно снимается).
 * Координаты — CAD: Z вверх, миллиметры.
 */
export function exportRoot(model: THREE.Group): THREE.Group {
  const saved: [THREE.Object3D, THREE.Vector3][] = [];
  model.traverse((o) => {
    if (!o.userData.base) return;
    saved.push([o, o.position.clone()]);
    o.position.copy(o.userData.base);
  });
  const clone = model.clone(true);
  saved.forEach(([o, p]) => o.position.copy(p));
  clone.updateMatrixWorld(true);
  return clone;
}
