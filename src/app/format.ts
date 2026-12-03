/** Форматирование величин для интерфейса. */

export interface Formatted {
  value: string;
  unit: string;
}

/** Масса в граммах: граммы или килограммы. */
export function fmtMass(g: number): Formatted {
  if (g >= 1000) return { value: (g / 1000).toFixed(3), unit: "кг" };
  if (g >= 10) return { value: g.toFixed(1), unit: "г" };
  return { value: g.toFixed(2), unit: "г" };
}

export function fmtMassText(g: number): string {
  const m = fmtMass(g);
  return `${m.value} ${m.unit}`;
}

/** Объём в кубических сантиметрах. */
export function fmtVolumeCm3(mm3: number): string {
  return (mm3 / 1000).toFixed(2);
}

/** Целое число с разрядами. */
export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("ru-RU");
}

/** Время построения. */
export function fmtDuration(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} с` : `${Math.round(ms)} мс`;
}
