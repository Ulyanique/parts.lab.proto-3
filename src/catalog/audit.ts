import type { PartDef, Row } from "@/engine";
import { ISO261_COARSE_PITCH } from "./reference/iso261";
import { validatePart, formatIssues } from "./schema";

export type AuditSeverity = "error" | "warning";

export interface AuditIssue {
  severity: AuditSeverity;
  /** Идентификатор детали или таблицы: `part:iso4014`, `table:metric`. */
  target: string;
  message: string;
}

export interface AuditInput {
  parts: Record<string, PartDef>;
  tables: Record<string, Record<string, Row>>;
}

/**
 * Аудит каталога по единому стандарту parts.lab: схема, паспорт стандартов,
 * отметка о сверке и шаги резьбы по ISO 261. Ошибки блокируют PR, предупреждения — план работ.
 */
export function auditCatalog({ parts, tables }: AuditInput): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const add = (severity: AuditSeverity, target: string, message: string) => issues.push({ severity, target, message });

  for (const [id, raw] of Object.entries(parts)) {
    const target = `part:${id}`;
    const result = validatePart(raw);
    if (!result.ok) {
      add("error", target, `не проходит схему: ${formatIssues(result.issues)}`);
      continue;
    }
    // Производные детали наследуют паспорт базы только если не задают свой.
    const def = result.part;
    const standards = def.standards ?? (def.extends ? parts[def.extends]?.standards : undefined);
    if (!standards || standards.length === 0) add("error", target, "не указан ни один стандарт (поле standards)");
    if (!def.checked) add("warning", target, "нет отметки о сверке с изданием стандарта (поле checked)");
  }

  for (const [name, rows] of Object.entries(tables)) {
    for (const [key, row] of Object.entries(rows)) {
      const { d, P } = row;
      if (typeof d !== "number" || typeof P !== "number") continue;
      const ref = ISO261_COARSE_PITCH[d];
      if (ref === undefined) add("warning", `table:${name}`, `${key}: диаметра ${d} мм нет в ряду ISO 261`);
      else if (Math.abs(ref - P) > 1e-9) add("error", `table:${name}`, `${key}: шаг ${P} мм, по ISO 261 крупный шаг ${ref} мм`);
    }
  }
  return issues;
}
