import { z } from "zod";

/** Значение каталога: число либо строка-выражение. */
export const Expr = z.union([z.number(), z.string()]);
export const ExprList = z.union([Expr, z.array(Expr)]);
export const Axis = z.enum(["x", "y", "z"]);
export const UVMode = z.enum(["turned", "iso"]);
export const Row = z.record(z.string(), z.union([z.number(), z.string()]));

export const ArraySpec = z.looseObject({
  type: z.enum(["linear", "polar"]).optional(),
  count: Expr,
  step: ExprList.optional(),
  start: Expr.optional(),
  axis: Axis.optional(),
});

export const Clip = z.looseObject({
  sides: Expr,
  af: Expr,
  rot: Expr.optional(),
  n: Expr.optional(),
});
