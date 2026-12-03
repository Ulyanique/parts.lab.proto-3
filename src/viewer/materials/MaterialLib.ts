import * as THREE from "three";
import type { MaterialDef } from "@/engine";
import { noiseCanvas, type NoiseKind } from "./noise/canvas";

const FALLBACK: MaterialDef = { color: "#999", metalness: 1, roughness: 0.4 };

/** Кэш материалов и процедурных текстур микрорельефа по ключам каталога. */
export class MaterialLib {
  private readonly cache = new Map<string, THREE.MeshPhysicalMaterial>();
  private readonly textures = new Map<string, THREE.CanvasTexture>();
  private wireframe = false;

  constructor(
    private readonly defs: Record<string, MaterialDef>,
    private readonly maxAnisotropy = 8
  ) {}

  get(key: string): THREE.MeshPhysicalMaterial {
    let m = this.cache.get(key);
    if (m) return m;
    m = this.create(this.defs[key] ?? FALLBACK);
    m.name = key;
    m.wireframe = this.wireframe;
    this.cache.set(key, m);
    return m;
  }

  setWireframe(on: boolean): void {
    this.wireframe = on;
    this.cache.forEach((m) => (m.wireframe = on));
  }

  dispose(): void {
    this.cache.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.cache.clear();
    this.textures.clear();
  }

  private create(d: MaterialDef): THREE.MeshPhysicalMaterial {
    const m = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(d.color),
      metalness: d.metalness ?? 1,
      roughness: d.roughness ?? 0.4,
      clearcoat: d.clearcoat ?? 0,
      clearcoatRoughness: d.clearcoatRoughness ?? 0.1,
      envMapIntensity: 1,
    });
    if (!d.tex || d.tex === "none") return m;
    const kind = d.tex as NoiseKind;
    const t = this.texture(kind);
    m.roughnessMap = t;
    m.bumpMap = t;
    m.bumpScale = (d.bump ?? 0.05) * (kind === "turned" ? 0.04 : 1);
    return m;
  }

  private texture(kind: NoiseKind): THREE.CanvasTexture {
    let t = this.textures.get(kind);
    if (t) return t;
    t = new THREE.CanvasTexture(noiseCanvas(kind));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = this.maxAnisotropy;
    const repeat = kind === "turned" ? 2.5 : 6;
    if (kind === "turned") t.repeat.set(1, 1 / repeat);
    else t.repeat.set(1 / repeat, 1 / repeat);
    t.needsUpdate = true;
    this.textures.set(kind, t);
    return t;
  }
}
