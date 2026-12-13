/**
 * Форматирование величин для интерфейса по LABS UI-52, UI-53: десятичная запятая, разряды и пробел перед
 * единицей — неразрывные (`Intl.NumberFormat("ru-RU")`). Данные (JSON, ссылки, экспорт, шаблоны обозначений
 * `fmt`) сюда не относятся и всегда пишутся с точкой (`fmtNum` в движке).
 */

/** Неразрывный пробел между значением и единицей. */
export const NBSP = "\u00a0";

export interface Formatted {
  value: string;
  unit: string;
}

const cache = new Map<string, Intl.NumberFormat>();

function nf(min: number, max: number): Intl.NumberFormat {
  const key = `${min}:${max}`;
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: min, maximumFractionDigits: max })));
  return f;
}

/** Число с фиксированным числом знаков: `fmtFixed(4.7213, 2)` → «4,72». −0 выводится как «0». */
export function fmtFixed(n: number, digits: number): string {
  if (!Number.isFinite(n)) return "—";
  const r = Number(n.toFixed(digits));
  return nf(digits, digits).format(r === 0 ? 0 : r);
}

/** Число без лишних нулей (до `maxDigits` знаков): 1.25 → «1,25», 30 → «30». */
export function fmtNumber(n: number, maxDigits = 4): string {
  if (!Number.isFinite(n)) return "—";
  const r = Number(n.toFixed(maxDigits));
  return nf(0, maxDigits).format(r === 0 ? 0 : r);
}

/** Значение-строка из движка («12.5», «—», «M12×1.25»): числа переводятся в русскую запись, прочее — как есть. */
export function fmtValueText(s: string): string {
  return /^-?\d+(\.\d+)?$/.test(s) ? fmtNumber(Number(s), 6) : s;
}

/** Масса в граммах (UI-53): < 10 г — два знака, < 1000 г — один, иначе килограммы с тремя знаками. */
export function fmtMass(g: number): Formatted {
  // Граница считается после округления: 999,96 г — это уже 1,000 кг, а не «1000,0 г».
  if (Number(g.toFixed(1)) >= 1000) return { value: fmtFixed(g / 1000, 3), unit: "кг" };
  if (Number(g.toFixed(2)) >= 10) return { value: fmtFixed(g, 1), unit: "г" };
  return { value: fmtFixed(g, 2), unit: "г" };
}

export function fmtMassText(g: number): string {
  const m = fmtMass(g);
  return `${m.value}${NBSP}${m.unit}`;
}

/** Объём в кубических сантиметрах (без единицы), два знака. */
export function fmtVolumeCm3(mm3: number): string {
  return fmtFixed(mm3 / 1000, 2);
}

/** Целое число с разрядами. */
export function fmtInt(n: number): string {
  return fmtFixed(Math.round(n), 0);
}

/** Время построения. */
export function fmtDuration(ms: number): string {
  return ms >= 1000 ? `${fmtFixed(ms / 1000, 1)}${NBSP}с` : `${Math.round(ms)}${NBSP}мс`;
}
