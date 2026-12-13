import type { PartDef, StandardRef } from "@/engine";

/** Основной стандарт детали (`rel: «осн.»`), иначе первый указанный. */
export function primaryStandard(part: PartDef): StandardRef | undefined {
  const list = part.standards ?? [];
  return list.find((s) => s.rel === "осн.") ?? list[0];
}

/** Остальные стандарты детали: идентичные и близкие аналоги. */
export function relatedStandards(part: PartDef): StandardRef[] {
  const primary = primaryStandard(part);
  return (part.standards ?? []).filter((s) => s !== primary);
}

/** Краткая подпись связи со стандартом для подсказки. */
export function describeRel(ref: StandardRef): string {
  const rel = ref.rel === "осн." ? "основной стандарт" : ref.rel === "=" ? "идентичен" : "близкий аналог";
  return ref.note ? `${rel}: ${ref.note}` : rel;
}
