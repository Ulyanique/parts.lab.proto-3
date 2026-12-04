import { useEffect, useRef } from "react";
import { isTypingTarget, matchAction } from "./keymap";

export type HotkeyHandlers = Partial<Record<string, () => void>>;

/**
 * Глобальные горячие клавиши по общей раскладке (LABS UI-40, UI-41). Срабатывают только действия,
 * для которых передан обработчик. Esc здесь не обрабатывается: его закрывают сами панели и диалоги.
 * Пока открыт модальный диалог, клавиши не перехватываются.
 */
export function useHotkeys(handlers: HotkeyHandlers): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key === "Escape" || isTypingTarget(e.target)) return;
      if (document.querySelector("dialog[open]")) return;
      const ids = new Set(Object.keys(ref.current).filter((id) => ref.current[id]));
      const action = matchAction(e, ids);
      if (!action) return;
      e.preventDefault();
      ref.current[action.id]?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
