import * as THREE from "three";

/** Допуск сварки вершин, мм. */
export const WELD_TOLERANCE = 1e-4;

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

type AnyAttribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/**
 * Сварка вершин по всем атрибутам: значения квантуются с допуском и сравниваются
 * через хеш-таблицу с открытой адресацией. Результат всегда индексированный.
 *
 * Сетка пересобирается: кольцо вершин на оси вращения становится одной вершиной,
 * и треугольники, схлопнувшиеся в отрезок, можно распознать по повторяющимся индексам.
 * Собственная реализация быстрее `mergeVertices` из three.js на больших сетках
 * (там хеш собирается строками).
 */
export function weld(g: THREE.BufferGeometry, tolerance = WELD_TOLERANCE): THREE.BufferGeometry {
  const names = Object.keys(g.attributes);
  const attrs = names.map((n) => g.attributes[n]);
  if (attrs.length === 0) return g;
  const stride = attrs.reduce((sum, a) => sum + a.itemSize, 0);
  const count = attrs[0].count;
  const quantized = quantize(attrs, count, stride, 1 / tolerance);

  let capacity = 16;
  while (capacity < count * 2) capacity *= 2;
  const mask = capacity - 1;
  const table = new Int32Array(capacity).fill(-1);
  const newIndex = new Uint32Array(count);
  const kept = new Uint32Array(count);
  let keptCount = 0;

  for (let i = 0; i < count; i++) {
    const base = i * stride;
    let hash = FNV_OFFSET;
    for (let k = 0; k < stride; k++) {
      hash ^= quantized[base + k];
      hash = Math.imul(hash, FNV_PRIME);
    }
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x85ebca6b);
    hash ^= hash >>> 13;
    let slot = hash & mask;
    let found = -1;
    while (table[slot] !== -1) {
      const j = table[slot];
      if (same(quantized, base, j * stride, stride)) {
        found = j;
        break;
      }
      slot = (slot + 1) & mask;
    }
    if (found >= 0) {
      newIndex[i] = newIndex[found];
    } else {
      table[slot] = i;
      newIndex[i] = keptCount;
      kept[keptCount++] = i;
    }
  }

  if (keptCount === count && g.index) return g;
  return rebuild(g, names, attrs, kept, keptCount, newIndex, count);
}

function quantize(attrs: AnyAttribute[], count: number, stride: number, scale: number): Int32Array {
  const out = new Int32Array(count * stride);
  let offset = 0;
  for (const a of attrs) {
    const size = a.itemSize;
    const arr = isPlain(a) ? a.array : null;
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < size; k++) {
        const v = arr ? arr[i * size + k] : a.getComponent(i, k);
        out[offset + i * stride + k] = Math.round(v * scale);
      }
    }
    offset += size;
  }
  return out;
}

function isPlain(a: AnyAttribute): a is THREE.BufferAttribute {
  return (a as THREE.BufferAttribute).isBufferAttribute === true;
}

function same(q: Int32Array, a: number, b: number, stride: number): boolean {
  for (let k = 0; k < stride; k++) if (q[a + k] !== q[b + k]) return false;
  return true;
}

/** Собирает новую геометрию из `keptCount` уникальных вершин и пересчитанного индекса. */
function rebuild(
  g: THREE.BufferGeometry,
  names: string[],
  attrs: AnyAttribute[],
  kept: Uint32Array,
  keptCount: number,
  newIndex: Uint32Array,
  count: number
): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  attrs.forEach((a, n) => {
    const size = a.itemSize;
    const src = isPlain(a) ? a.array : null;
    const dst = new Float32Array(keptCount * size);
    for (let v = 0; v < keptCount; v++) {
      const from = kept[v];
      for (let k = 0; k < size; k++) dst[v * size + k] = src ? src[from * size + k] : a.getComponent(from, k);
    }
    out.setAttribute(names[n], new THREE.BufferAttribute(dst, size, a.normalized));
  });
  const index = g.index ? g.index.array : null;
  const dst = new Uint32Array(index ? index.length : count);
  if (index) for (let i = 0; i < index.length; i++) dst[i] = newIndex[index[i]];
  else for (let i = 0; i < count; i++) dst[i] = newIndex[i];
  out.setIndex(new THREE.BufferAttribute(dst, 1));
  return out;
}
