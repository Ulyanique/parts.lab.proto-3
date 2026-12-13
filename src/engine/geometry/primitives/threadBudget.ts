import { BuildError } from "../../errors";

/** Бюджет треугольников на одну резьбовую поверхность. */
export const THREAD_TRIANGLE_BUDGET = 240_000;
/** Ниже этого числа секторов резьба теряет форму, поэтому дальше не упрощаем. */
export const THREAD_MIN_THETA = 24;

export interface ThreadResolution {
  turns: number;
  profilePoints: number;
  requested: number;
  budget?: number;
  minTheta?: number;
}

/** Ближайшее чётное число секторов не меньше 2 (чередование диагоналей сетки требует чётного N). */
export const evenTheta = (n: number): number => Math.max(2, 2 * Math.round(n / 2));

/**
 * Число секторов резьбы, укладывающееся в бюджет треугольников. Всегда чётное.
 * Длинные резьбы автоматически упрощаются; если упрощения недостаточно —
 * построение отклоняется с понятным сообщением.
 */
export function fitThreadResolution(r: ThreadResolution): number {
  const budget = r.budget ?? THREAD_TRIANGLE_BUDGET;
  const minTheta = r.minTheta ?? THREAD_MIN_THETA;
  const perTheta = r.turns * r.profilePoints * 2;
  const requested = evenTheta(r.requested);
  if (perTheta <= 0 || perTheta * requested <= budget) return requested;
  const fitted = 2 * Math.floor(budget / perTheta / 2);
  if (fitted >= minTheta) return fitted;
  const need = Math.round(perTheta * minTheta);
  throw new BuildError(
    `Резьба слишком длинная: даже при минимальной дискретизации нужно ${need} треугольников (бюджет ${budget}). Уменьшите длину или увеличьте шаг.`
  );
}
