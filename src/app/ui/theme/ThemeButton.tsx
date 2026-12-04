import { useState } from "react";
import { button } from "../styles";
import { THEME_LABEL, applyTheme, nextTheme, readTheme, writeTheme, type Theme } from "./theme";

/** Значки — SVG, а не символы шрифта: ◐ ● ○ есть не во всех шрифтах (в портативном Chromium их нет). */
function ThemeIcon({ theme }: { theme: Theme }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className="block">
      <circle cx="8" cy="8" r="6.25" fill={theme === "dark" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" />
      {theme === "system" && <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />}
    </svg>
  );
}

/** Переключатель темы в шапке (LABS UI-02): система → тёмная → светлая. */
export function ThemeButton() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  const toggle = () => {
    const next = nextTheme(theme);
    applyTheme(next);
    writeTheme(next);
    setTheme(next);
  };

  return (
    <button
      type="button"
      className={button}
      onClick={toggle}
      title={`Тема: ${THEME_LABEL[theme]}. Нажмите, чтобы выбрать: ${THEME_LABEL[nextTheme(theme)]}`}
      aria-label={`Тема: ${THEME_LABEL[theme]}`}
    >
      <ThemeIcon theme={theme} />
    </button>
  );
}
