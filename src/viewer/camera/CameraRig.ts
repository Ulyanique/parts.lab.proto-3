import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { VIEW_DIRECTIONS, type ViewName } from "./views";

/** Камера и управление орбитой: виды, ограничения дистанции, плавное вращение. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 5000);
  readonly controls: OrbitControls;

  constructor(dom: HTMLElement, onChange: () => void) {
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotateSpeed = 1.2;
    this.controls.addEventListener("change", onChange);
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** Ограничения дистанции и глубины по габаритному радиусу модели. */
  fitLimits(radius: number): void {
    this.controls.minDistance = radius * 0.4;
    this.controls.maxDistance = radius * 14;
    this.camera.near = radius * 0.05;
    this.camera.far = radius * 120;
    this.camera.updateProjectionMatrix();
  }

  setView(view: ViewName, radius: number, target: THREE.Vector3): void {
    this.place(new THREE.Vector3(...VIEW_DIRECTIONS[view]).normalize(), radius, target);
  }

  /** Вписать модель в кадр, сохранив направление взгляда (LABS VW-03, клавиша F). */
  fit(radius: number, target: THREE.Vector3): void {
    const dir = this.camera.position.clone().sub(this.controls.target);
    if (dir.lengthSq() < 1e-12) dir.set(...VIEW_DIRECTIONS.iso);
    this.place(dir.normalize(), radius, target);
  }

  /** Камера на расстоянии вписывания R / sin(fov/2) · 1,35 от цели по направлению `dir`. */
  private place(dir: THREE.Vector3, radius: number, target: THREE.Vector3): void {
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.35;
    this.controls.target.copy(target);
    this.camera.position.copy(target).addScaledVector(dir, dist);
    this.camera.lookAt(target);
    this.controls.update();
  }

  /** Сменить цель обзора, сохранив текущее направление и дистанцию камеры. */
  retarget(target: THREE.Vector3): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    this.controls.target.copy(target);
    this.camera.position.copy(target).add(offset);
    this.controls.update();
  }

  /** Обновление управления. true — камера ещё движется (инерция, автовращение). */
  update(): boolean {
    return this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }
}
