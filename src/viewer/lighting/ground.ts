import * as THREE from "three";

/** Плоскость, принимающая тень от модели. */
export function createGround(): THREE.Mesh {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/** Подгон плоскости под габариты модели. */
export function fitGround(ground: THREE.Mesh, radius: number): void {
  ground.scale.setScalar(radius * 24);
  ground.position.y = -radius * 0.0008;
}
