// Безопасный (локальный) вычислитель выражений для JSON-каталога.
// Все размеры в каталоге могут быть числами либо строками-выражениями,
// например "d/2 - 0.625*0.866*P" или "l<=125 ? 2*d+6 : 2*d+12".

export type Scope = Record<string, any>;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const MATH: Scope = {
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
};

const cache = new Map<string, Function>();

export function makeScope(base: Scope): Scope {
  return { ...MATH, ...base };
}

export function ev(e: any, scope: Scope): any {
  if (e === null || e === undefined) return e;
  if (typeof e === "number" || typeof e === "boolean") return e;
  if (Array.isArray(e)) return e.map((x) => ev(x, scope));
  if (typeof e !== "string") return e;
  const t = e.trim();
  if (t === "") return e;
  const n = Number(t);
  if (!Number.isNaN(n)) return n;
  const names = Object.keys(scope);
  const key = names.join(",") + "=>" + t;
  let fn = cache.get(key);
  if (!fn) {
    try {
      fn = new Function(...names, `"use strict"; return (${t});`);
    } catch (err) {
      throw new Error(`Синтаксическая ошибка в выражении «${t}»`);
    }
    cache.set(key, fn);
  }
  try {
    return fn(...names.map((k) => scope[k]));
  } catch (err: any) {
    throw new Error(`Ошибка вычисления «${t}»: ${err?.message ?? err}`);
  }
}

export function num(e: any, scope: Scope, what = "значение"): number {
  const v = ev(e, scope);
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`Некорректное ${what}: «${String(e)}» → ${String(v)}`);
  }
  return v;
}

export function fmtNum(v: number, digits = 4): string {
  if (!Number.isFinite(v)) return String(v);
  const s = v.toFixed(digits);
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

// Подстановка {выражение} в шаблон обозначения
export function fmt(template: string, scope: Scope): string {
  return template.replace(/\{([^}]+)\}/g, (_, ex) => {
    const v = ev(ex, scope);
    return typeof v === "number" ? fmtNum(v) : String(v);
  });
}
