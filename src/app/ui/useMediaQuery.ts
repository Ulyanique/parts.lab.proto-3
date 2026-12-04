import { useSyncExternalStore } from "react";

/** Брейкпоинты интерфейса — те же, что у Tailwind (`md`, `lg`). */
export const MEDIA = {
  md: "(min-width: 768px)",
  lg: "(min-width: 1024px)",
} as const;

/**
 * Совпадает ли медиазапрос. Без `matchMedia` (тесты, SSR) считается, что экран широкий:
 * так раскладка по умолчанию совпадает с настольной.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener("change", notify);
      return () => mql.removeEventListener("change", notify);
    },
    () => (typeof window.matchMedia === "function" ? window.matchMedia(query).matches : true),
    () => true,
  );
}
