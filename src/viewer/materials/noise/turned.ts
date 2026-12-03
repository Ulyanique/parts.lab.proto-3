/** Детерминированный линейный конгруэнтный генератор. */
export function lcg(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Токарные риски: периодический одномерный шум по вертикали (несколько октав)
 * и слабый шум по горизонтали. Возвращает яркость 0…1 для каждой строки.
 */
export function turnedRows(H: number, rnd: () => number): Float32Array {
  const octaves = [8, 32, 128, 512];
  const lattices = octaves.map((n) => Array.from({ length: n }, () => rnd()));
  const row = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    let v = 0,
      amp = 0.5,
      total = 0;
    octaves.forEach((n, i) => {
      const t = (y / H) * n;
      const i0 = Math.floor(t) % n,
        i1 = (i0 + 1) % n,
        f = t - Math.floor(t);
      const s = f * f * (3 - 2 * f);
      v += (lattices[i][i0] * (1 - s) + lattices[i][i1] * s) * amp;
      total += amp;
      amp *= 0.62;
    });
    row[y] = v / total;
  }
  return row;
}
