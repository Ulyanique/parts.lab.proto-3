/**
 * Общая раскладка клавиш LABS (standards/keymap.json, правила UI-40 … UI-42).
 * Чистые функции без DOM-зависимостей: сопоставление события с действием и фильтр «не горячая клавиша».
 */
import keymap from "../../../../standards/keymap.json";

export interface KeyAction {
  id: string;
  label: string;
  hint: string;
  /** event.code без Shift. */
  code?: string[];
  /** event.code с Shift. */
  shiftCode?: string[];
  /** event.key (символ). */
  key?: string[];
  /** Нужен Ctrl или ⌘. */
  mod?: boolean;
  scope?: string;
}

/** Общие действия всех лабораторий плюс предметные действия parts.lab. */
export const KEY_ACTIONS: readonly KeyAction[] = [...keymap.actions, ...keymap.domain["parts.lab"]] as KeyAction[];

/** Минимум полей KeyboardEvent, нужный для сопоставления (удобно для тестов). */
export type KeyInput = Pick<KeyboardEvent, "code" | "key" | "shiftKey" | "ctrlKey" | "metaKey" | "altKey" | "repeat">;

/** Действие для нажатия или `undefined`. Учитываются только `ids` (реализованные действия). */
export function matchAction(e: KeyInput, ids?: ReadonlySet<string>, actions: readonly KeyAction[] = KEY_ACTIONS): KeyAction | undefined {
  if (e.altKey || e.repeat) return undefined;
  const mod = e.ctrlKey || e.metaKey;
  const pool = actions.filter((a) => (!ids || ids.has(a.id)) && !!a.mod === mod);
  // Сначала символ (`?` — справка, даже если физически это клавиша `/`), затем физическая клавиша.
  return (
    pool.find((a) => a.key?.includes(e.key)) ??
    pool.find((a) => (e.shiftKey ? a.shiftCode : a.code)?.includes(e.code))
  );
}

/** Нажатие внутри поля ввода или редактируемого текста — не горячая клавиша (UI-41). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  const input = el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']");
  if (!input) return false;
  // Флажки, переключатели и ползунки клавиатуру как текст не принимают.
  return !(input instanceof HTMLInputElement && ["checkbox", "radio", "range", "button", "submit"].includes(input.type));
}
