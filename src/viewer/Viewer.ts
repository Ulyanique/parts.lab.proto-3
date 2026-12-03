import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MaterialLib } from "./materials";

export type ViewName = "iso" | "front" | "right" | "top";

// Студийное освещение: тёмная комната + софтбоксы. Из неё запекается карта окружения (PMREM),
// благодаря чему металл получает реалистичные протяжённые блики.
function buildStudio(): THREE.Scene {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(60, 40, 60),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.07, 0.072, 0.076), side: THREE.BackSide })
  );
  room.position.y = 14;
  s.add(room);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.14, 0.14, 0.15) })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -5.99;
  s.add(floor);
  const box = (w: number, h: number, pos: [number, number, number], c: [number, number, number]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  box(22, 22, [0, 30, 0], [4.2, 4.2, 4.3]); // верхний
  box(16, 10, [-24, 9, 18], [9, 8.7, 8.2]); // ключевой тёплый
  box(4, 22, [26, 8, 4], [9, 9.5, 10.5]); // правая полоса, холодная
  box(26, 3, [0, 4, -26], [5, 5, 5]); // контровая полоса
  box(3, 18, [-27, 6, -10], [3.5, 3.6, 3.8]); // левая полоса
  box(14, 5, [14, -2, 24], [1.6, 1.6, 1.7]); // заполняющий снизу
  // кольцо вертикальных полос — для бликов на цилиндрических поверхностях
  const ints = [3.2, 6.5, 2.4, 5.2, 3.8, 7];
  ints.forEach((k, i) => {
    const a = (i / ints.length) * Math.PI * 2 + 0.5;
    box(3 + (i % 3), 20, [Math.cos(a) * 27, 5, Math.sin(a) * 27], [k, k, k * 1.04]);
  });
  return s;
}

export class Viewer {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  stage = new THREE.Group();
  modelRoot = new THREE.Group();
  model: THREE.Group | null = null;
  lib: MaterialLib;
  key: THREE.DirectionalLight;
  top: THREE.DirectionalLight;
  ground: THREE.Mesh;
  radius = 30;
  private raf = 0;
  private ro: ResizeObserver;
  private wire = false;
  private env: THREE.Texture;
  private container: HTMLElement;

  constructor(container: HTMLElement, materials: Record<string, any>) {
    this.container = container;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer = r;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(0x000000, 0);
    container.appendChild(r.domElement);
    r.domElement.style.display = "block";
    r.domElement.style.width = "100%";
    r.domElement.style.height = "100%";

    this.lib = new MaterialLib(materials, r.capabilities.getMaxAnisotropy());

    const pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(buildStudio(), 0.015).texture;
    pm.dispose();
    this.scene.environment = this.env;
    this.scene.environmentIntensity = 1.0;

    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 5000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.autoRotateSpeed = 1.2;

    this.key = new THREE.DirectionalLight(0xfff4e6, 1.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.radius = 5;
    this.key.shadow.blurSamples = 16;
    this.top = new THREE.DirectionalLight(0xe8f0ff, 0.5);
    this.top.castShadow = true;
    this.top.shadow.mapSize.set(1024, 1024);
    this.top.shadow.radius = 8;
    this.scene.add(this.key, this.key.target, this.top, this.top.target);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.32 }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.modelRoot.rotation.x = -Math.PI / 2; // Z вверх (CAD) → Y вверх (three)
    this.stage.add(this.modelRoot);
    this.scene.add(this.stage);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private lastRadius = 0;

  setModel(group: THREE.Group | null, refit = true) {
    if (this.model) {
      this.modelRoot.remove(this.model);
      this.model.traverse((o: any) => o.isMesh && o.geometry?.dispose());
    }
    this.model = group;
    if (!group) return;
    group.traverse((o: any) => {
      if (o.isMesh) {
        o.material = this.lib.get(o.userData.mat);
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.modelRoot.add(group);
    this.applyWire();
    this.stage.position.set(0, 0, 0);
    this.stage.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.modelRoot);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    this.stage.position.set(-c.x, -box.min.y, -c.z);
    this.stage.updateMatrixWorld(true);
    this.radius = Math.max(size.length() / 2, 1);
    const R = this.radius;
    const ratio = this.lastRadius ? R / this.lastRadius : 0;
    const keepCamera = !refit && ratio > 0.5 && ratio < 2;
    this.lastRadius = R;

    this.ground.scale.setScalar(R * 24);
    this.ground.position.y = -R * 0.0008;
    const tgt = new THREE.Vector3(0, size.y / 2, 0);
    this.key.position.set(R * 2.4, size.y / 2 + R * 3.6, R * 2.2);
    this.key.target.position.copy(tgt);
    this.top.position.set(-R * 0.6, size.y / 2 + R * 5, -R * 0.4);
    this.top.target.position.copy(tgt);
    for (const l of [this.key, this.top]) {
      const sc = l.shadow.camera as THREE.OrthographicCamera;
      sc.left = sc.bottom = -R * 1.6;
      sc.right = sc.top = R * 1.6;
      sc.near = R * 0.2;
      sc.far = R * 12;
      sc.updateProjectionMatrix();
      l.shadow.bias = -0.00015;
      l.shadow.normalBias = R * 0.0025;
    }
    this.controls.minDistance = R * 0.4;
    this.controls.maxDistance = R * 14;
    this.camera.near = R * 0.05;
    this.camera.far = R * 120;
    this.camera.updateProjectionMatrix();
    if (keepCamera) {
      const off = this.camera.position.clone().sub(this.controls.target);
      this.controls.target.copy(tgt);
      this.camera.position.copy(tgt).add(off);
      this.controls.update();
    } else this.setView("iso", false);
  }

  setView(v: ViewName, animate = true) {
    void animate;
    const R = this.radius;
    const dist = (R / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 1.35;
    const dirs: Record<ViewName, [number, number, number]> = {
      iso: [0.78, 0.56, 0.9],
      front: [0, 0.04, 1],
      right: [1, 0.04, 0],
      top: [0.0001, 1, 0.0001],
    };
    const d = new THREE.Vector3(...dirs[v]).normalize();
    const size = new THREE.Box3().setFromObject(this.modelRoot).getSize(new THREE.Vector3());
    const tgt = new THREE.Vector3(0, size.y / 2, 0);
    this.controls.target.copy(tgt);
    this.camera.position.copy(tgt).addScaledVector(d, dist);
    this.camera.lookAt(tgt);
    this.controls.update();
  }

  setExplode(t: number) {
    if (!this.model) return;
    this.model.traverse((o) => {
      const e = o.userData.explode as number[] | undefined;
      if (!e || (e[0] === 0 && e[1] === 0 && e[2] === 0)) return;
      if (!o.userData.base) o.userData.base = o.position.clone();
      const b = o.userData.base as THREE.Vector3;
      o.position.set(b.x + e[0] * t, b.y + e[1] * t, b.z + e[2] * t);
    });
  }

  setWireframe(on: boolean) {
    this.wire = on;
    this.applyWire();
  }
  private applyWire() {
    this.lib["cache"].forEach((m) => (m.wireframe = this.wire));
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
  }

  /** Клон модели в CAD-координатах (Z вверх, мм), в собранном состоянии. */
  exportRoot(): THREE.Group | null {
    if (!this.model) return null;
    const saved: [THREE.Object3D, THREE.Vector3][] = [];
    this.model.traverse((o) => {
      if (o.userData.base) {
        saved.push([o, o.position.clone()]);
        o.position.copy(o.userData.base);
      }
    });
    const clone = this.model.clone(true);
    saved.forEach(([o, p]) => o.position.copy(p));
    clone.updateMatrixWorld(true);
    return clone;
  }

  snapshot(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/png");
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.lib.dispose();
    this.env.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
