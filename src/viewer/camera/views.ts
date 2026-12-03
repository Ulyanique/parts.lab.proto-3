/** Стандартные виды: изометрия, фронт, справа, сверху. */
export type ViewName = "iso" | "front" | "right" | "top";

export const VIEW_DIRECTIONS: Record<ViewName, [number, number, number]> = {
  iso: [0.78, 0.56, 0.9],
  front: [0, 0.04, 1],
  right: [1, 0.04, 0],
  top: [0.0001, 1, 0.0001],
};
