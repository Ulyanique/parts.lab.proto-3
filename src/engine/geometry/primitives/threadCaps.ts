/**
 * Замыкает контуры границы веером из точки на оси — тело становится замкнутым
 * и пригодным для булевых операций. `pos` и `index` должны иметь запас
 * на вершины и треугольники вееров; индексы пишутся начиная с `from`.
 * Возвращает позицию за последним записанным индексом.
 */
export function capLoops(pos: Float32Array, index: Uint32Array, loops: number[][], from: number): number {
  let v = pos.length / 3 - loops.length;
  let o = from;
  for (const loop of loops) {
    let zs = 0;
    for (const i of loop) zs += pos[i * 3 + 2];
    pos[v * 3] = 0;
    pos[v * 3 + 1] = 0;
    pos[v * 3 + 2] = zs / loop.length;
    for (let i = 0; i < loop.length; i++) {
      index[o++] = loop[(i + 1) % loop.length];
      index[o++] = loop[i];
      index[o++] = v;
    }
    v++;
  }
  return o;
}
