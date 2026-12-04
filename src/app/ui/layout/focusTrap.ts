/**
 * Удержание фокуса внутри выдвижной панели (STANDARD §6.5, WCAG 2.4.3).
 * Логика повторяет `ui/layout/Modal` из proto-4 (de5dc43), но без `<dialog>`: панель остаётся
 * тем же элементом на любой ширине экрана, и содержимое не перемонтируется при повороте.
 */

const FOCUSABLE = "button, input, select, textarea, a[href], [tabindex]";

/** Элементы, доступные с клавиатуры, в порядке обхода. */
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.hasAttribute("disabled") &&
      !el.closest("[inert], [hidden], [aria-hidden='true']") &&
      (typeof el.checkVisibility !== "function" || el.checkVisibility()),
  );
}

/**
 * Куда перевести фокус при нажатии Tab, чтобы он не покинул панель; `null` — оставить браузеру.
 * Фокус вне панели (например, на фоне) возвращается к первому или последнему элементу.
 */
export function trapTarget(items: HTMLElement[], active: Element | null, shift: boolean): HTMLElement | null {
  if (!items.length) return null;
  const first = items[0], last = items[items.length - 1];
  const inside = active !== null && items.includes(active as HTMLElement);
  if (!inside) return shift ? last : first;
  if (shift && active === first) return last;
  if (!shift && active === last) return first;
  return null;
}
