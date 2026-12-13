import { z } from "zod";
import type { PartDef } from "@/engine";
import { Child } from "./child";
import { Param } from "./param";
import { Checked, migrateLegacyPassport, StandardRef } from "./passport";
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
  standards: z.array(StandardRef).optional(),
  checked: Checked.optional(),
  notes: z.array(z.string()).optional(),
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

const refined = shape.superRefine((def, ctx) => {
  const primary = (def.standards ?? []).filter((s) => s.rel === "осн.").length;
  if (def.standards && def.standards.length > 0 && primary !== 1) {
    ctx.addIssue({ code: "custom", path: ["standards"], message: "Ровно один стандарт должен быть основным (rel: «осн.»)" });
  }
  const codes = (def.standards ?? []).map((s) => s.code);
  if (new Set(codes).size !== codes.length) {
    ctx.addIssue({ code: "custom", path: ["standards"], message: "Стандарт указан дважды" });
  }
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

/**
 * Полное описание детали каталога. Неизвестные поля сохраняются как есть,
 * устаревшие `std`/`eq` переводятся в `standards`.
 */
export const Part: z.ZodType<PartDef, unknown> = z.preprocess(migrateLegacyPassport, refined) as unknown as z.ZodType<PartDef, unknown>;
