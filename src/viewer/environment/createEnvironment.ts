import * as THREE from "three";
import { buildStudio } from "./studio";

/** Карта окружения, запечённая из студийной сцены. */
export function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(buildStudio(), 0.015).texture;
  pmrem.dispose();
  return env;
}
