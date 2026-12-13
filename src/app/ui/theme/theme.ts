/**
 * Тема оформления по LABS UI-02: «система / тёмная / светлая».
 * Выбор хранится в localStorage под общим для всех лабораторий ключом `lab.theme`
 * и применяется атрибутом `data-theme` на <html>. При «система» атрибута нет,
 * и тему выбирает CSS-медиазапрос `prefers-color-scheme` (standards/tokens/tokens.css).
 * До первой отрисовки то же самое делает встроенный скрипт в index.html.
 */

export const THEME_KEY = "lab.theme";
export const THEMES = ["system", "dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABEL: Record<Theme, string> = { system: "система", dark: "тёмная", light: "светлая" };

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/** Сохранённый выбор; повреждённое или недоступное хранилище — «система» (ST-11). */
export function readTheme(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): Theme {
  try {
    const value = storage?.getItem(THEME_KEY);
    return isTheme(value) ? value : "system";
  } catch {
    return "system";
  }
}

export function writeTheme(theme: Theme, storage: Pick<Storage, "setItem"> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(THEME_KEY, theme);
  } catch {
    // Приватный режим или переполнение: выбор действует до перезагрузки.
  }
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

/** Следующая тема по кругу для кнопки-переключателя. */
export function nextTheme(theme: Theme): Theme {
  return THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
}
