import type { V2 } from "../types";

/**
 * Точный объём резьбы — независимый контроль сетки (приём proto-4, `labs.bolt-thread-audit/1`).
 *
 * Наружная винтовая поверхность r = f(z − Pθ/2π) на участке длины L ограничивает объём
 * V = πL/P · ∫₀ᴾ f(u)² du: при любом z обход θ = 0…2π проходит ровно один период профиля.
 * Профиль сетки кусочно-линейный, и для отрезка длины Δu между радиусами a и b
 * ∫r² du = Δu·(a² + ab + b²)/3 — это не квадрат среднего радиуса.
 */

function knots(profile: readonly V2[], pitch: number): V2[] {
  if (!(pitch > 0)) throw new RangeError("Шаг резьбы должен быть положительным");
  if (profile.length < 1) throw new RangeError("Профиль резьбы пуст");
  for (let i = 1; i < profile.length; i++)
    if (!(profile[i][0] >= profile[i - 1][0])) throw new RangeError("Фазы профиля резьбы должны не убывать");
  const [u0, r0] = profile[0];
  if (!(profile[profile.length - 1][0] <= u0 + pitch)) throw new RangeError("Профиль резьбы длиннее шага");
  // Сетка соединяет последнюю точку витка с первой точкой следующего (threadRows).
  return [...profile, [u0 + pitch, r0]];
}

/** ∫ f(u)² du за один шаг для периодического кусочно-линейного профиля [фаза, радиус]. */
export function threadSquareIntegral(profile: readonly V2[], pitch: number): number {
  const k = knots(profile, pitch);
  let s = 0;
  for (let i = 1; i < k.length; i++) {
    const [ua, a] = k[i - 1];
    const [ub, b] = k[i];
    s += ((ub - ua) * (a * a + a * b + b * b)) / 3;
  }
  return s;
}

/** ∫ f(u) du за один шаг — нужен для разложения эффекта уменьшения всех радиусов на es. */
export function threadLinearIntegral(profile: readonly V2[], pitch: number): number {
  const k = knots(profile, pitch);
  let s = 0;
  for (let i = 1; i < k.length; i++) s += ((k[i][0] - k[i - 1][0]) * (k[i - 1][1] + k[i][1])) / 2;
  return s;
}

/** Непрерывный объём резьбы на участке длины L без фасок и сбега: πL/P·∫f². */
export function threadVolume(profile: readonly V2[], pitch: number, length: number): number {
  return ((Math.PI * length) / pitch) * threadSquareIntegral(profile, pitch);
}

/**
 * Во сколько раз объём витка сетки `threadGeometry` с N секторами меньше точного: sin(2π/N)/(2π/N).
 * Это площадь вписанного N-угольника к площади круга; при чётном N и чередовании диагоналей
 * (threadIndices) других погрешностей у полного витка нет — кроме округления координат до Float32.
 */
export function threadChordFactor(nTheta: number): number {
  const a = (2 * Math.PI) / nTheta;
  return Math.sin(a) / a;
}
