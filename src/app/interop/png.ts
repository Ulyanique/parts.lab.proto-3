import { unzlibSync } from "fflate";

/**
 * Средние значения каналов PNG — без canvas, одинаково в браузере, воркере и тестах.
 * Нужен импорту `appearance/1`: у материалов mat.lab цвет и шероховатость часто заданы картой, а не числом.
 *
 * Поддерживается то, что пишет canvas и типовые редакторы: 8 и 16 бит, серый, серый + альфа, RGB, RGBA,
 * без чересстрочности. Палитра и чересстрочный PNG отклоняются явно. Размер распакованных данных
 * вычисляется из IHDR до распаковки, поэтому «ZIP-бомба» внутри IDAT не раздувается сверх него.
 */

export const PNG_LIMITS = { pixels: 4096 * 4096, inflated: 72_000_000 } as const;

export interface PngMean {
  width: number;
  height: number;
  /** Средние значения R, G, B в диапазоне 0…1 (для серого все три равны), без гамма-преобразования. */
  mean: [number, number, number];
  /** Среднее после перевода sRGB → линейное пространство: для карт цвета. */
  linearMean: [number, number, number];
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 4: 2, 6: 4 };

/** sRGB (0…1) → линейное значение. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Линейное значение → sRGB (0…1). */
export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}

const LINEAR8 = Float64Array.from({ length: 256 }, (_, i) => srgbToLinear(i / 255));

export function pngMean(bytes: Uint8Array): PngMean {
  if (bytes.length < 33 || SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error("не PNG");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 8;
  let width = 0,
    height = 0,
    depth = 0,
    type = -1;
  const idat: Uint8Array[] = [];
  let idatLength = 0;
  let ended = false;
  while (pos + 12 <= bytes.length) {
    const length = view.getUint32(pos);
    const name = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const start = pos + 8;
    if (start + length + 4 > bytes.length) throw new Error("PNG обрезан");
    const data = bytes.subarray(start, start + length);
    if (pos === 8 && name !== "IHDR") throw new Error("PNG без IHDR");
    if (name === "IHDR") {
      width = view.getUint32(start);
      height = view.getUint32(start + 4);
      depth = data[8];
      type = data[9];
      if (data[10] !== 0 || data[11] !== 0) throw new Error("PNG: неизвестное сжатие или фильтр");
      if (data[12] !== 0) throw new Error("PNG с чересстрочностью не поддерживается");
      if (!CHANNELS[type]) throw new Error(type === 3 ? "PNG с палитрой не поддерживается" : "PNG: неизвестный тип цвета");
      if (depth !== 8 && depth !== 16) throw new Error(`PNG: глубина ${depth} бит не поддерживается`);
      if (!width || !height || width * height > PNG_LIMITS.pixels) throw new Error("PNG: недопустимый размер");
    } else if (name === "IDAT") {
      idat.push(data);
      idatLength += data.length;
    } else if (name === "IEND") {
      ended = true;
      break;
    }
    pos = start + length + 4;
  }
  if (!ended || !width) throw new Error("PNG обрезан");
  const channels = CHANNELS[type];
  const bpp = channels * (depth / 8);
  const stride = width * bpp;
  const expected = height * (stride + 1);
  if (expected > PNG_LIMITS.inflated) throw new Error("PNG слишком большой для разбора");
  const packed = new Uint8Array(idatLength);
  let offset = 0;
  for (const part of idat) {
    packed.set(part, offset);
    offset += part.length;
  }
  let raw: Uint8Array;
  try {
    raw = unzlibSync(packed, { out: new Uint8Array(expected) });
  } catch {
    throw new Error("PNG: повреждённые данные");
  }
  if (raw.length !== expected) throw new Error("PNG: размер данных не совпадает с IHDR");

  const sum = [0, 0, 0];
  const lin = [0, 0, 0];
  const scale = depth === 16 ? 65535 : 255;
  let prev = new Uint8Array(stride);
  let row = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const base = y * (stride + 1);
    const filter = raw[base];
    for (let x = 0; x < stride; x++) {
      const v = raw[base + 1 + x];
      const a = x >= bpp ? row[x - bpp] : 0;
      const b = prev[x];
      const c = x >= bpp ? prev[x - bpp] : 0;
      let out: number;
      if (filter === 0) out = v;
      else if (filter === 1) out = v + a;
      else if (filter === 2) out = v + b;
      else if (filter === 3) out = v + ((a + b) >> 1);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a),
          pb = Math.abs(p - b),
          pc = Math.abs(p - c);
        out = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else throw new Error("PNG: неизвестный фильтр строки");
      row[x] = out & 0xff;
    }
    const step = depth / 8;
    for (let x = 0; x < width; x++) {
      const p = x * bpp;
      for (let i = 0; i < 3; i++) {
        const q = p + (channels >= 3 ? i : 0) * step;
        if (depth === 8) {
          sum[i] += row[q];
          lin[i] += LINEAR8[row[q]];
        } else {
          const v = ((row[q] << 8) | row[q + 1]) / scale;
          sum[i] += v * 255;
          lin[i] += srgbToLinear(v);
        }
      }
    }
    [prev, row] = [row, prev];
  }
  const n = width * height;
  return {
    width,
    height,
    mean: [sum[0] / n / 255, sum[1] / n / 255, sum[2] / n / 255],
    linearMean: [lin[0] / n, lin[1] / n, lin[2] / n],
  };
}
