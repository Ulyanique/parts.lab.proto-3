import * as THREE from "three";
import type { MaterialDef } from "@/engine";
import { CameraRig } from "./camera/CameraRig";
import type { ViewName } from "./camera/views";
import { createRenderer } from "./core/createRenderer";
import { observeSize } from "./core/observeSize";
import { PostPipeline } from "./core/PostPipeline";
import { RenderLoop } from "./core/RenderLoop";
import { disposeObject } from "./core/disposeObject";
import { createEnvironment } from "./environment/createEnvironment";
import { fitGround, createGround } from "./lighting/ground";
import { createLights, fitLights, type LightRig } from "./lighting/lights";
import { MaterialLib } from "./materials/MaterialLib";
import { ModelStage } from "./model/ModelStage";

/**
 * Фасад вьюера: рендерер, сцена, камера, свет и модель.
 * Отрисовка выполняется по требованию — кадр запрашивается при изменениях.
 */
export class Viewer {
  readonly scene = new THREE.Scene();
  readonly renderer: THREE.WebGLRenderer;
  readonly rig: CameraRig;
  readonly stage: ModelStage;
  private readonly lib: MaterialLib;
  private readonly lights: LightRig;
  private readonly ground: THREE.Mesh;
  private readonly env: THREE.WebGLRenderTarget;
  private readonly loop: RenderLoop;
  private readonly post: PostPipeline;
  private readonly stopObserving: () => void;
  private radius = 30;
  private lastRadius = 0;
  private disposed = false;

  constructor(container: HTMLElement, materials: Record<string, MaterialDef>) {
    this.renderer = createRenderer(container);
    this.lib = new MaterialLib(materials);
    this.env = createEnvironment(this.renderer);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 1.0;

    this.loop = new RenderLoop(this.renderFrame);
    this.rig = new CameraRig(this.renderer.domElement, () => this.loop.request());
    this.lights = createLights();
    this.ground = createGround();
    this.stage = new ModelStage(this.lib);
    this.scene.add(this.lights.key, this.lights.key.target, this.lights.top, this.lights.top.target, this.ground, this.stage.stage);
    this.post = new PostPipeline(this.renderer, this.scene, this.rig.camera);

    this.stopObserving = observeSize(container, (w, h) => this.resize(w, h));
  }

  /** Заменить модель (null — убрать). При `refit` камера возвращается к изометрии, иначе сохраняет ракурс. */
  setModel(group: THREE.Group | null, refit = true): void {
    if (!group) {
      this.stage.clear();
      this.loop.request();
      return;
    }
    const metrics = this.stage.setModel(group);
    const ratio = this.lastRadius ? metrics.radius / this.lastRadius : 0;
    const keepCamera = !refit && ratio > 0.5 && ratio < 2;
    this.radius = this.lastRadius = metrics.radius;
    fitGround(this.ground, metrics.radius);
    fitLights(this.lights, metrics.radius, metrics.height);
    this.post.fit(metrics.radius);
    this.rig.fitLimits(metrics.radius);
    if (keepCamera) this.rig.retarget(metrics.target);
    else this.rig.setView("iso", metrics.radius, metrics.target);
    this.loop.request();
  }

  setView(view: ViewName): void {
    const target = new THREE.Vector3(0, this.stage.model ? this.currentHeight() : 0, 0);
    this.rig.setView(view, this.radius, target);
    this.loop.request();
  }

  /** Вписать модель в кадр, не меняя направления взгляда. */
  fit(): void {
    const target = new THREE.Vector3(0, this.stage.model ? this.currentHeight() : 0, 0);
    this.rig.fit(this.radius, target);
    this.loop.request();
  }

  setExplode(t: number): void {
    if (!this.stage.model) return;
    this.stage.setExplode(t);
    this.loop.request();
  }

  /** Описания материалов каталога вместе с импортированными пользователем. */
  setMaterials(materials: Record<string, MaterialDef>): void {
    this.lib.setDefs(materials);
  }

  setWireframe(on: boolean): void {
    this.lib.setWireframe(on);
    this.post.setEnabled(!on);
    this.loop.request();
  }

  setAutoRotate(on: boolean): void {
    this.rig.controls.autoRotate = on;
    this.loop.request();
  }

  /** Клон модели в CAD-координатах (Z вверх, мм), в собранном состоянии. */
  exportRoot(): THREE.Group | null {
    return this.stage.exportRoot();
  }

  /** Снимок текущего кадра в PNG (data URL). */
  snapshot(): string {
    this.post.render();
    return this.renderer.domElement.toDataURL("image/png");
  }

  /** Освободить все ресурсы вьюера. Повторный вызов ничего не делает. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loop.stop();
    this.stopObserving();
    this.rig.dispose();
    this.stage.dispose();
    this.lib.dispose();
    this.post.dispose();
    this.scene.environment = null;
    this.env.dispose();
    disposeObject(this.ground);
    this.lights.key.dispose(); // освобождает карту теней
    this.lights.top.dispose();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.post.setSize(width, height);
    this.rig.setAspect(width, height);
    this.loop.request();
  }

  private currentHeight(): number {
    const box = new THREE.Box3().setFromObject(this.stage.modelRoot);
    return box.getSize(new THREE.Vector3()).y;
  }

  private renderFrame = (): void => {
    const moving = this.rig.update();
    this.post.render();
    if (moving) this.loop.request();
  };
}
