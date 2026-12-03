export const GROUPS: Record<string, string> = {
  fasteners: "Крепёж",
  bearings: "Подшипники",
  rolling: "Тела качения",
  pins: "Штифты и шпонки",
  seals: "Уплотнения",
};

export const GROUP_ORDER = ["fasteners", "bearings", "rolling", "pins", "seals"];

export const DEFAULT_PART = "iso4014";

/** Группа детали или имя группы для деталей без явной группы. */
export function groupOf(group: string | undefined): string {
  return group ?? "custom";
}

export function groupName(group: string): string {
  return GROUPS[group] ?? "Пользовательские";
}
