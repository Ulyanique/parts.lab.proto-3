/** Число витков резьбы с запасом по одному шагу с каждого конца. */
export function threadTurns(pitch: number, z0: number, z1: number): number {
  return Math.ceil((z1 - (z0 - pitch)) / pitch) + 1;
}

export interface ThreadRows {
  /** Число строк сетки. */
  K: number;
  turns: number;
  rowZ: Float64Array;
  rowR: Float64Array;
}

/**
 * Строки винтовой сетки: для каждого витка повторяется профиль резьбы,
 * фаза которого задаёт высоту, а радиус — форму витка.
 */
export function threadRows(profile: [number, number][], pitch: number, z0: number, z1: number): ThreadRows {
  const m = profile.length;
  const zStart = z0 - pitch;
  const turns = threadTurns(pitch, z0, z1);
  const K = turns * m + 1;
  const rowZ = new Float64Array(K);
  const rowR = new Float64Array(K);
  for (let k = 0; k < K; k++) {
    rowZ[k] = zStart + Math.floor(k / m) * pitch + profile[k % m][0];
    rowR[k] = profile[k % m][1];
  }
  return { K, turns, rowZ, rowR };
}

/**
 * Координаты вершин: столбец j повёрнут на угол 2πj/N и сдвинут по высоте на P·j/N,
 * то есть виток поднимается на один шаг за оборот.
 */
export function threadPositions(N: number, K: number, rowR: Float64Array, rowZ: Float64Array, pitch: number, left: boolean): Float32Array {
  const pos = new Float32Array(N * K * 3);
  const dir = left ? -1 : 1;
  for (let j = 0; j < N; j++) {
    const th = (2 * Math.PI * j) / N;
    const co = Math.cos(th),
      si = Math.sin(th) * dir;
    const off = (pitch * j) / N;
    let o = j * K * 3;
    for (let k = 0; k < K; k++) {
      const r = rowR[k];
      pos[o++] = r * co;
      pos[o++] = r * si;
      pos[o++] = rowZ[k] + off;
    }
  }
  return pos;
}

/**
 * Индексы винтовой сетки. Соседний столбец смещён по строкам на шаг резьбы:
 * при замыкании окружности последний столбец переходит на один профиль вверх.
 *
 * Четырёхугольник сетки на боковой стороне витка не плоский: столбец поднимается на P/N.
 * Если всегда делить его одной диагональю, каждый добавляет тетраэдр одного знака — объём
 * смещается на величину первого порядка по 1/N (у M10 при N = 64 это +0,017 % объёма резьбы). Поэтому в нечётных столбцах
 * диагональ другая: при чётном N смещения взаимно уничтожаются, и объём витка сетки равен
 * точному интегралу, умноженному на sin(2π/N)/(2π/N) (см. threadVolume.ts).
 */
export function threadIndices(N: number, K: number, m: number): Uint32Array {
  const perColumn = (K - 1) * 6;
  const index = new Uint32Array(N * perColumn);
  let o = 0;
  for (let j = 0; j < N; j++) {
    const nj = (j + 1) % N;
    const shift = j === N - 1 ? m : 0;
    const limit = j === N - 1 ? K - m - 1 : K - 1;
    const colA = j * K,
      colB = nj * K;
    for (let k = 0; k < limit; k++) {
      const A = colA + k,
        B = colB + k + shift,
        C = B + 1,
        D = A + 1;
      if (j % 2 === 0) {
        index[o++] = A;
        index[o++] = B;
        index[o++] = C;
        index[o++] = A;
        index[o++] = C;
        index[o++] = D;
      } else {
        index[o++] = A;
        index[o++] = B;
        index[o++] = D;
        index[o++] = B;
        index[o++] = C;
        index[o++] = D;
      }
    }
  }
  return o === index.length ? index : index.slice(0, o);
}

/**
 * Два замкнутых контура границы винтовой сетки (нижний и верхний) в порядке обхода.
 * Индекс вершины — j·K + k. Контуры вычисляются по построению сетки, без перебора рёбер.
 */
export function threadBoundaryLoops(N: number, K: number, m: number): [number[], number[]] {
  const bottom: number[] = [];
  for (let j = 0; j < N; j++) bottom.push(j * K);
  for (let k = m; k >= 1; k--) bottom.push(k);
  const top: number[] = [];
  for (let k = K - m - 1; k <= K - 1; k++) top.push((N - 1) * K + k);
  for (let j = N - 2; j >= 0; j--) top.push(j * K + K - 1);
  return [bottom, top];
}
