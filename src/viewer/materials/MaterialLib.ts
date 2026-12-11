import * as THREE from "three";
import type { MaterialDef } from "@/engine";
import { applySurfaceShader } from "./surfaceShader";

const FALLBACK: MaterialDef = { color: "#999", metalness: 1, roughness: 0.4 };

/** Кэш материалов по ключам каталога. Микрорельеф процедурный (см. surfaceShader), текстур нет. */
export class MaterialLib {
  private readonly cache = new Map<string, THREE.MeshPhysicalMaterial>();
  private wireframe = false;

  constructor(private defs: Record<string, MaterialDef>) {}

  /**
   * Новый набор описаний (например, после импорта материала). Кэш сбрасывается только у ключей,
   * описание которых изменилось; меши получат новые материалы при следующей установке модели.
   */
  setDefs(defs: Record<string, MaterialDef>): void {
    for (const [key, m] of this.cache) {
      if (defs[key] === this.defs[key]) continue;
      m.dispose();
      this.cache.delete(key);
    }
    this.defs = defs;
  }

  get(key: string): THREE.MeshPhysicalMaterial {
    let m = this.cache.get(key);
    if (m) return m;
    const d = this.defs[key] ?? FALLBACK;
    m = physical(d);
    applySurfaceShader(m, d);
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
    this.cache.clear();
  }
}

function physical(d: MaterialDef): THREE.MeshPhysicalMaterial {
  const [tmin, tmax] = d.iridescenceThickness ?? [100, 400];
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(d.color),
    metalness: d.metalness ?? 1,
    roughness: d.roughness ?? 0.4,
    clearcoat: d.clearcoat ?? 0,
    clearcoatRoughness: d.clearcoatRoughness ?? 0.1,
    iridescence: d.iridescence ?? 0,
    iridescenceIOR: d.iridescenceIOR ?? 1.3,
    iridescenceThicknessMinimum: tmin,
    iridescenceThicknessMaximum: tmax,
    envMapIntensity: 1,
  });
}
