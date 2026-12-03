import type { PartDef } from "@/engine";
import { Part } from "./part";

export interface ValidationIssue {
  path: string;
  message: string;
}

export type ValidationResult = { ok: true; part: PartDef } | { ok: false; issues: ValidationIssue[] };

/** Проверка описания детали по схеме каталога. */
export function validatePart(input: unknown): ValidationResult {
  const result = Part.safeParse(input);
  if (result.success) return { ok: true, part: result.data };
  return {
    ok: false,
    issues: result.error.issues.map((i) => ({ path: i.path.join(".") || "(корень)", message: i.message })),
  };
}

/** Краткое сообщение об ошибках проверки для интерфейса. */
export function formatIssues(issues: ValidationIssue[], limit = 4): string {
  const shown = issues.slice(0, limit).map((i) => `${i.path}: ${i.message}`);
  const rest = issues.length - shown.length;
  return shown.join("; ") + (rest > 0 ? `; и ещё ${rest}` : "");
}
