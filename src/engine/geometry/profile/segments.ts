/**
 * Число секторов тела вращения по допустимому отклонению хорды от дуги.
 * Результат кратен 4 и ограничен диапазоном [min, max].
 */
export function autoSeg(rmax: number, tol: number, min: number, max: number): number {
  const n = Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - tol / Math.max(rmax, 1e-3))));
  return Math.min(max, Math.max(min, Math.ceil(n / 4) * 4));
}
