import { isoField } from "./iso";
import { lcg, turnedRows } from "./turned";

export type NoiseKind = "turned" | "iso";

/** Процедурная текстура микрорельефа на canvas. */
export function noiseCanvas(kind: NoiseKind): HTMLCanvasElement {
  const W = kind === "turned" ? 128 : 256;
  const H = kind === "turned" ? 1024 : 256;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(W, H);
  const rnd = lcg(kind === "turned" ? 1337 : 4242);
  const field = kind === "turned" ? turnedField(W, H, rnd) : grainField(W, H, rnd);
  for (let i = 0; i < W * H; i++) {
    const o = i * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.max(0, Math.min(1, field[i])) * 255;
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function turnedField(W: number, H: number, rnd: () => number): Float32Array {
  const rows = turnedRows(H, rnd);
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) out[y * W + x] = 0.7 + (rows[y] - 0.5) * 0.6 + (rnd() - 0.5) * 0.06;
  }
  return out;
}

function grainField(W: number, H: number, rnd: () => number): Float32Array {
  const noise = isoField(W, H, rnd);
  return noise.map((v) => 0.5 + (v - 0.5) * 1.6);
}
