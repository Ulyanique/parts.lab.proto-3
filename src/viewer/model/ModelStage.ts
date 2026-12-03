import * as THREE from "three";
import type { MaterialLib } from "../materials/MaterialLib";
import { applyExplode } from "./explode";
import { exportRoot } from "./exportRoot";

export interface ModelMetrics {
  radius: number;
  height: number;
  target: THREE.Vector3;
}

/**
 * Сцена модели: корневая группа с переводом CAD-координат (Z вверх) в three.js (Y вверх),
 * назначение материалов, центрирование на «полу» и разнесение.
 */
export class ModelStage {
  readonly stage = new THREE.Group();
  readonly modelRoot = new THREE.Group();
  model: THREE.Group | null = null;

  constructor(private readonly lib: MaterialLib) {
    this.modelRoot.rotation.x = -Math.PI / 2;
    this.stage.add(this.modelRoot);
  }

  /** Заменить модель. Возвращает габариты для настройки камеры и света. */
  setModel(group: THREE.Group): ModelMetrics {
    this.disposeModel();
    this.model = group;
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.material = this.lib.get(mesh.userData.mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    this.modelRoot.add(group);
    return this.measure();
  }

  setExplode(t: number): void {
    if (this.model) applyExplode(this.model, t);
  }

  /** Убрать модель со сцены и освободить её геометрию. */
  clear(): void {
    this.disposeModel();
  }

  exportRoot(): THREE.Group | null {
    return this.model ? exportRoot(this.model) : null;
  }

  dispose(): void {
    this.disposeModel();
  }

  private measure(): ModelMetrics {
    this.stage.position.set(0, 0, 0);
    this.stage.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.modelRoot);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    this.stage.position.set(-center.x, -box.min.y, -center.z);
    this.stage.updateMatrixWorld(true);
    return { radius: Math.max(size.length() / 2, 1), height: size.y, target: new THREE.Vector3(0, size.y / 2, 0) };
  }

  private disposeModel(): void {
    if (!this.model) return;
    this.modelRoot.remove(this.model);
    const seen = new Set<THREE.BufferGeometry>();
    this.model.traverse((o) => {
      const geometry = (o as THREE.Mesh).geometry;
      if (geometry && !seen.has(geometry)) {
        seen.add(geometry);
        geometry.dispose();
      }
    });
    this.model = null;
  }
}
