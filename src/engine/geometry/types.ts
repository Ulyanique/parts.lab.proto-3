/** Точка профиля тела вращения: [радиус, высота]. */
export type V2 = [number, number];

export interface Profile {
  pts: V2[];
  /** Радиус скругления в каждой вершине (0 — без скругления). */
  fil: number[];
}

/** Ограничение тела вращения правильным многоугольником («под ключ»). */
export interface ClipSpec {
  sides: number;
  af: number;
  rot: number;
  perSide: number;
}
