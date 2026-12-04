import { formatIssues, validatePart } from "@/catalog/schema";
import type { PartDef } from "@/engine";
import { errorMessage } from "@/shared/errorMessage";

export type ImportResult = { ok: true; parts: PartDef[]; params?: Record<string, any> } | { ok: false; error: string };

function primitives(value: unknown): Record<string, any> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
  return out;
}

/** Наибольший размер импортируемого файла (LABS ST-22). */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** Проверка размера до чтения файла: понятная ошибка вместо зависшей вкладки. */
export function checkImportSize(bytes: number): string | null {
  return bytes > MAX_IMPORT_BYTES ? `Импорт: файл больше ${MAX_IMPORT_BYTES / 1024 / 1024} МБ` : null;
}

/**
 * Разбор импортируемого файла: одна деталь или массив деталей. Описания проходят
 * проверку по схеме каталога; сохранённые параметры (`_params`) восстанавливаются.
 */
export function parseImport(text: string): ImportResult {
  try {
    const data: unknown = JSON.parse(text);
    const list = Array.isArray(data) ? data : [data];
    if (list.length === 0) return { ok: false, error: "Импорт: файл не содержит деталей" };
    const parts: PartDef[] = [];
    let params: Record<string, any> | undefined;
    list.forEach((item, i) => {
      if (typeof item !== "object" || item === null || Array.isArray(item)) throw new Error(`запись №${i + 1} не является описанием детали`);
      const { _params, ...def } = item as Record<string, unknown>;
      const result = validatePart(def);
      if (!result.ok) throw new Error(`«${String(def.id ?? "без id")}»: ${formatIssues(result.issues)}`);
      parts.push(result.part);
      if (i === 0) params = primitives(_params);
    });
    return { ok: true, parts, params };
  } catch (e) {
    return { ok: false, error: `Импорт: ${errorMessage(e)}` };
  }
}
