import { z } from "zod";
import type { PartDef } from "@/engine";
import { Child } from "./child";
import { Param } from "./param";
import { Expr, Row } from "./primitives";
import { Solid } from "./solid";

const Show = z.union([
  z.string(),
  z.looseObject({ id: z.string(), expr: Expr.optional(), label: z.string().optional(), unit: z.string().optional() }),
]);

const shape = z.looseObject({
  id: z.string().min(1).regex(/^[A-Za-z0-9_.-]+$/, "Идентификатор может содержать только латинские буквы, цифры, «_», «-» и «.»"),
  group: z.string().optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  std: z.string().optional(),
  eq: z.array(z.string()).optional(),
  designation: z.string().optional(),
  extends: z.string().optional(),
  dropRows: z.array(z.string()).optional(),
  table: z.string().optional(),
  rowParam: z.string().optional(),
  rows: z.record(z.string(), Row).optional(),
  params: z.array(Param).optional(),
  vars: z.record(z.string(), Expr).optional(),
  checks: z.array(z.looseObject({ if: Expr, msg: z.string() })).optional(),
  show: z.array(Show).optional(),
  solids: z.array(Solid).optional(),
  children: z.array(Child).optional(),
});

/** Полное описание детали каталога. Неизвестные поля сохраняются как есть. */
export const Part: z.ZodType<PartDef, unknown> = shape.superRefine((def, ctx) => {
  const ids = (def.params ?? []).map((p) => p.id);
  if (def.rowParam && !ids.includes(def.rowParam)) {
    ctx.addIssue({ code: "custom", path: ["rowParam"], message: `Параметр «${def.rowParam}» отсутствует в params` });
  }
  for (const id of new Set(ids)) {
    if (ids.filter((x) => x === id).length > 1) {
      ctx.addIssue({ code: "custom", path: ["params"], message: `Дублирующийся параметр «${id}»` });
    }
  }
  (def.children ?? []).forEach((child, i) => {
    if (!child.ref && !child.solids) {
      ctx.addIssue({ code: "custom", path: ["children", i], message: "Компонент должен содержать ref или solids" });
    }
  });
});
