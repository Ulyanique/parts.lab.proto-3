import type * as THREE from "three";

export type BooleanMode = "subtract" | "intersect" | "union";

/**
 * Порт булева ядра. Реализация обязана возвращать замкнутую сетку
 * и отклонять операцию (BuildError), если входные тела не замкнуты.
 */
export interface BooleanKernel {
  readonly id: string;
  subtract(a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]): THREE.BufferGeometry;
  intersect(a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]): THREE.BufferGeometry;
  union(a: THREE.BufferGeometry, bs: readonly THREE.BufferGeometry[]): THREE.BufferGeometry;
}
