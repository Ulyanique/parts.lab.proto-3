import * as THREE from "three";

const DEG = Math.PI / 180;

/** Перенос и поворот геометрии (углы в градусах, порядок XYZ). */
export function applyTransform(g: THREE.BufferGeometry, pos: number[], rotDeg: number[]): void {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotDeg[0] * DEG, rotDeg[1] * DEG, rotDeg[2] * DEG, "XYZ"));
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(pos[0], pos[1], pos[2]), q, new THREE.Vector3(1, 1, 1)));
}
