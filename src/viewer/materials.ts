import * as THREE from "three";

// Процедурные текстуры микрорельефа: токарные риски и зернистая поверхность.
function noiseCanvas(kind: "turned" | "iso"): HTMLCanvasElement {
  const W = kind === "turned" ? 128 : 256;
  const H = kind === "turned" ? 1024 : 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  // детерминированный ГПСЧ
  let seed = kind === "turned" ? 1337 : 4242;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  if (kind === "turned") {
    // 1D value-noise по вертикали (периодический) + слабый шум по горизонтали
    const octs = [8, 32, 128, 512];
    const lat = octs.map((n) => Array.from({ length: n }, () => rnd()));
    const row = new Float32Array(H);
    for (let y = 0; y < H; y++) {
      let v = 0,
        amp = 0.5,
        tot = 0;
      octs.forEach((n, i) => {
        const t = (y / H) * n;
        const i0 = Math.floor(t) % n,
          i1 = (i0 + 1) % n,
          f = t - Math.floor(t);
        const s = f * f * (3 - 2 * f);
        v += (lat[i][i0] * (1 - s) + lat[i][i1] * s) * amp;
        tot += amp;
        amp *= 0.62;
      });
      row[y] = v / tot;
    }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const g = Math.max(0, Math.min(1, 0.7 + (row[y] - 0.5) * 0.6 + (rnd() - 0.5) * 0.06));
        const o = (y * W + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = g * 255;
        img.data[o + 3] = 255;
      }
  } else {
    // 2D fbm (периодический)
    const octs = [4, 8, 16, 32, 64];
    const lat = octs.map((n) => Array.from({ length: n * n }, () => rnd()));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        let v = 0,
          amp = 0.5,
          tot = 0;
        octs.forEach((n, i) => {
          const tx = (x / W) * n,
            ty = (y / H) * n;
          const x0 = Math.floor(tx) % n,
            y0 = Math.floor(ty) % n,
            x1 = (x0 + 1) % n,
            y1 = (y0 + 1) % n;
          let fx = tx - Math.floor(tx),
            fy = ty - Math.floor(ty);
          fx = fx * fx * (3 - 2 * fx);
          fy = fy * fy * (3 - 2 * fy);
          const a = lat[i][y0 * n + x0] * (1 - fx) + lat[i][y0 * n + x1] * fx;
          const b = lat[i][y1 * n + x0] * (1 - fx) + lat[i][y1 * n + x1] * fx;
          v += (a * (1 - fy) + b * fy) * amp;
          tot += amp;
          amp *= 0.55;
        });
        const g = Math.max(0, Math.min(1, 0.5 + (v / tot - 0.5) * 1.6));
        const o = (y * W + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = g * 255;
        img.data[o + 3] = 255;
      }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export class MaterialLib {
  private cache = new Map<string, THREE.MeshPhysicalMaterial>();
  private tex = new Map<string, THREE.CanvasTexture>();
  constructor(private defs: Record<string, any>, private maxAniso = 8) {}

  private texture(kind: "turned" | "iso", repeatY: number): THREE.CanvasTexture {
    const key = kind + repeatY;
    let t = this.tex.get(key);
    if (!t) {
      t = new THREE.CanvasTexture(noiseCanvas(kind));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = this.maxAniso;
      if (kind === "turned") t.repeat.set(1, 1 / repeatY);
      else t.repeat.set(1 / repeatY, 1 / repeatY);
      t.needsUpdate = true;
      this.tex.set(key, t);
    }
    return t;
  }

  get(key: string): THREE.MeshPhysicalMaterial {
    let m = this.cache.get(key);
    if (m) return m;
    const d = this.defs[key] ?? { color: "#999", metalness: 1, roughness: 0.4 };
    m = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(d.color),
      metalness: d.metalness ?? 1,
      roughness: d.roughness ?? 0.4,
      clearcoat: d.clearcoat ?? 0,
      clearcoatRoughness: d.clearcoatRoughness ?? 0.1,
      envMapIntensity: 1,
    });
    if (d.tex && d.tex !== "none") {
      const kind = d.tex as "turned" | "iso";
      const t = this.texture(kind, kind === "turned" ? 2.5 : 6);
      m.roughnessMap = t;
      m.bumpMap = t;
      m.bumpScale = (d.bump ?? 0.05) * (kind === "turned" ? 0.04 : 1);
    }
    m.name = key;
    this.cache.set(key, m);
    return m;
  }

  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.tex.forEach((t) => t.dispose());
    this.cache.clear();
    this.tex.clear();
  }
}
