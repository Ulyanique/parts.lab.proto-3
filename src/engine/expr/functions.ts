import type { Scope } from "../types";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * Функции и константы, доступные выражениям каталога.
 * Это единственный источник вызываемых значений: всё, чего здесь нет, вызвать нельзя.
 */
export const MATH_SCOPE: Scope = Object.freeze({
  PI: Math.PI,
  T30: Math.tan(Math.PI / 6),
  SQRT3: Math.sqrt(3),
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sqrt: Math.sqrt,
  abs: Math.abs,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  hypot: Math.hypot,
  sign: Math.sign,
  exp: Math.exp,
  log: Math.log,
  rad: (d: number) => (d * Math.PI) / 180,
  deg: (r: number) => (r * 180) / Math.PI,
  clamp,
  lerp: (a: number, b: number, t: number) => a + (b - a) * t,
  Number,
  String,
  Boolean,
  parseFloat,
  parseInt,
  isNaN,
  isFinite,
  Math,
});

export function makeScope(base: Scope): Scope {
  return { ...MATH_SCOPE, ...base };
}
