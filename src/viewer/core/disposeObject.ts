import type * as THREE from "three";

/**
 * Освободить геометрии и материалы всех сеток поддерева (каждый ресурс — ровно один раз).
 * Текстуры материалов не трогаются: ими владеет создатель (например, `MaterialLib`).
 * Возвращает число освобождённых ресурсов — для тестов и диагностики.
 */
export function disposeObject(root: THREE.Object3D): number {
  const seen = new Set<{ dispose(): void }>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(o as THREE.Line).isLine && !(o as THREE.Points).isPoints) return;
    if (mesh.geometry) seen.add(mesh.geometry);
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) seen.add(m);
  });
  for (const r of seen) r.dispose();
  return seen.size;
}
