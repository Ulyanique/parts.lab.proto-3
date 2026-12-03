import { z } from "zod";

/**
 * Код стандарта в едином формате parts.lab: обозначение органа, номер, часть, год, форма.
 * Примеры: `ISO 4762`, `ISO 3290-1`, `ISO 4014:2011`, `DIN 6885-1 A`, `DIN EN ISO 4762`,
 * `ГОСТ 7798-70`, `ГОСТ ISO 4032-2014`, `ГОСТ Р ИСО 4762-2012`.
 * Пояснения вроде «(≈)» или «кл. A» в код не входят: для них есть `rel` и `note`.
 */
export const STANDARD_CODE = /^(ISO|IEC|EN|EN ISO|DIN|DIN ISO|DIN EN|DIN EN ISO|ГОСТ|ГОСТ Р|ГОСТ ISO|ГОСТ Р ИСО|ASME|JIS) \d+(\.\d+)?(-\d+)*(:\d{4})?( [A-Z])?$/;

export const StandardRel = z.enum(["осн.", "=", "≈"]);

export const StandardRef = z.object({
  code: z.string().regex(STANDARD_CODE, "Код стандарта не соответствует единому формату (пример: «ISO 4014», «ГОСТ 7798-70»)"),
  rel: StandardRel,
  note: z.string().min(1).optional(),
});

/** Дата в формате ISO 8601: ГГГГ-ММ-ДД. */
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Дата в формате ГГГГ-ММ-ДД");

export const Checked = z.object({
  date: IsoDate,
  source: z.string().min(1),
  manual: z.string().optional(),
  ignore: z.array(z.string()).optional(),
});

/**
 * Перевод устаревших полей `std` и `eq` в `standards`. Нужен для описаний,
 * сохранённых старыми версиями в `localStorage` и в экспортированных JSON.
 * Пояснения в скобках («DIN 934 (≈)») переносятся в `note`; строки, которые не являются
 * кодом стандарта («Каталожная деталь»), — в `notes`, чтобы не потерять их и не сломать проверку.
 */
export function migrateLegacyPassport(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const src = input as Record<string, unknown>;
  if (!("std" in src) && !("eq" in src)) return input;
  const { std, eq, ...rest } = src;
  if (rest.standards !== undefined) return rest;
  const standards: { code: string; rel: string; note?: string }[] = [];
  const notes: string[] = Array.isArray(rest.notes) ? [...(rest.notes as string[])] : [];
  const push = (raw: unknown, rel: string) => {
    if (typeof raw !== "string" || !raw.trim()) return;
    const m = /^(.*?)\s*\((.*)\)\s*$/.exec(raw.trim());
    const code = (m ? m[1] : raw).trim();
    const note = m?.[2].trim();
    if (!STANDARD_CODE.test(code) || standards.some((s) => s.code === code)) {
      notes.push(raw.trim());
      return;
    }
    // Основным становится первый корректный код.
    const role = standards.length === 0 ? "осн." : rel;
    standards.push(note && note !== "≈" ? { code, rel: role, note } : { code, rel: role });
  };
  push(std, "осн.");
  if (Array.isArray(eq)) eq.forEach((e) => push(e, "≈"));
  const out: Record<string, unknown> = { ...rest };
  if (standards.length) out.standards = standards;
  if (notes.length) out.notes = notes;
  return out;
}
