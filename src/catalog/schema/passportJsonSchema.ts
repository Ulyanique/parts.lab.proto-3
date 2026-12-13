import { z } from "zod";
import { Checked, StandardRef } from "./passport";

/** Постоянный идентификатор схемы паспорта (общий для экосистемы parts.lab). */
export const PASSPORT_SCHEMA_ID = "https://parts.lab/schemas/part-passport/v1.json";

/**
 * Паспорт детали: только поля, общие для всех репозиториев. Остальные поля описания
 * (геометрия, параметры) у каждого репозитория свои, поэтому они разрешены, но не проверяются.
 */
const Passport = z.looseObject({
  id: z.string().regex(/^[A-Za-z0-9_.-]+$/),
  standards: z.array(StandardRef).min(1),
  checked: Checked.optional(),
  notes: z.array(z.string()).optional(),
});

/**
 * JSON Schema (draft 2020-12) паспорта детали — машиночитаемый контракт STANDARD.md §4.1.
 * Генерируется из схем zod, чтобы не расходиться с проверкой в приложении.
 */
export function passportJsonSchema(): Record<string, unknown> {
  const generated = z.toJSONSchema(Passport, { target: "draft-2020-12" }) as Record<string, unknown>;
  const { $schema, ...rest } = generated;
  return {
    $schema,
    $id: PASSPORT_SCHEMA_ID,
    title: "Паспорт детали parts.lab",
    description:
      "Общие для всех репозиториев parts.lab поля описания детали: идентификатор, стандарты, отметка о сверке, примечания. " +
      "Ровно один стандарт должен иметь rel «осн.»; это правило проверяется приложением и аудитом (в JSON Schema не выражается без потери читаемости).",
    ...rest,
  };
}
