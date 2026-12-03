/**
 * Периодический двумерный шум с несколькими октавами (зернистая поверхность).
 * Возвращает значения 0…1 для всех пикселей изображения W×H.
 */
export function isoField(W: number, H: number, rnd: () => number): Float32Array {
  const octaves = [4, 8, 16, 32, 64];
  const lattices = octaves.map((n) => Array.from({ length: n * n }, () => rnd()));
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = 0,
        amp = 0.5,
        total = 0;
      for (let i = 0; i < octaves.length; i++) {
        const n = octaves[i];
        const tx = (x / W) * n,
          ty = (y / H) * n;
        const x0 = Math.floor(tx) % n,
          y0 = Math.floor(ty) % n;
        const x1 = (x0 + 1) % n,
          y1 = (y0 + 1) % n;
        let fx = tx - Math.floor(tx),
          fy = ty - Math.floor(ty);
        fx = fx * fx * (3 - 2 * fx);
        fy = fy * fy * (3 - 2 * fy);
        const a = lattices[i][y0 * n + x0] * (1 - fx) + lattices[i][y0 * n + x1] * fx;
        const b = lattices[i][y1 * n + x0] * (1 - fx) + lattices[i][y1 * n + x1] * fx;
        v += (a * (1 - fy) + b * fy) * amp;
        total += amp;
        amp *= 0.55;
      }
      out[y * W + x] = v / total;
    }
  }
  return out;
}
