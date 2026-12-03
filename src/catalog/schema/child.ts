import { z } from "zod";
import { ArraySpec, Expr, ExprList } from "./primitives";
import { Solid } from "./solid";

/** Вложенный компонент: ссылка на деталь каталога (`ref`) или встроенные тела (`solids`). */
export const Child = z.looseObject({
  name: z.string().optional(),
  if: Expr.optional(),
  material: z.string().optional(),
  ref: z.string().optional(),
  args: z.record(z.string(), Expr).optional(),
  at: ExprList.optional(),
  rot: ExprList.optional(),
  pattern: ArraySpec.optional(),
  explode: ExprList.optional(),
  solids: z.array(Solid).optional(),
});
