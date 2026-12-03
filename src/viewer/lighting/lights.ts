import * as THREE from "three";

export interface LightRig {
  key: THREE.DirectionalLight;
  top: THREE.DirectionalLight;
}

/** Ключевой тёплый и верхний холодный источники с тенями. */
export function createLights(): LightRig {
  const key = new THREE.DirectionalLight(0xfff4e6, 1.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  const top = new THREE.DirectionalLight(0xe8f0ff, 0.5);
  top.castShadow = true;
  top.shadow.mapSize.set(1024, 1024);
  top.shadow.radius = 8;
  return { key, top };
}

/** Наведение источников и теневых камер на модель по её габаритному радиусу и высоте. */
export function fitLights(lights: LightRig, radius: number, height: number): void {
  const target = new THREE.Vector3(0, height / 2, 0);
  lights.key.position.set(radius * 2.4, height / 2 + radius * 3.6, radius * 2.2);
  lights.key.target.position.copy(target);
  lights.top.position.set(-radius * 0.6, height / 2 + radius * 5, -radius * 0.4);
  lights.top.target.position.copy(target);
  for (const light of [lights.key, lights.top]) {
    const cam = light.shadow.camera;
    cam.left = cam.bottom = -radius * 1.6;
    cam.right = cam.top = radius * 1.6;
    cam.near = radius * 0.2;
    cam.far = radius * 12;
    cam.updateProjectionMatrix();
    light.shadow.bias = -0.00015;
    light.shadow.normalBias = radius * 0.0025;
  }
}
