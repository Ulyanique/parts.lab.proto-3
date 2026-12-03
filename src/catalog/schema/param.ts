import { z } from "zod";
import { Expr } from "./primitives";

const Option = z.union([z.string(), z.looseObject({ value: z.string(), label: z.string() })]);

/** Параметр детали, отображаемый в интерфейсе. */
export const Param = z.looseObject({
  id: z.string().min(1),
  label: z.string().optional(),
  type: z.enum(["select", "number", "material"]),
  options: z.array(Option).optional(),
  from: z.literal("rows").optional(),
  default: z.any().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  step: z.number().optional(),
  stdMin: Expr.optional(),
  stdMax: Expr.optional(),
  series: z.array(z.number()).optional(),
  unit: z.string().optional(),
});
