import type { V2 } from "../types";

/** Записывает один столбец сетки: точки профиля, повёрнутые на угол theta. */
export function writeColumn(pos: Float32Array, col: number, rows: number, pts: V2[], theta: number): void {
  const co = Math.cos(theta),
    si = Math.sin(theta);
  for (let k = 0; k < rows; k++) {
    const o = (col * rows + k) * 3;
    pos[o] = pts[k][0] * co;
    pos[o + 1] = pts[k][0] * si;
    pos[o + 2] = pts[k][1];
  }
}

/** Индексы треугольников замкнутой по окружности сетки (столбцы × строки). */
export function revolveIndices(cols: number, rows: number, closed: boolean): number[] {
  const index: number[] = [];
  const kmax = closed ? rows : rows - 1;
  for (let c = 0; c < cols; c++) {
    const c2 = (c + 1) % cols;
    for (let k = 0; k < kmax; k++) {
      const k2 = (k + 1) % rows;
      const A = c * rows + k,
        B = c2 * rows + k,
        C = c2 * rows + k2,
        D = c * rows + k2;
      index.push(A, B, C, A, C, D);
    }
  }
  return index;
}
