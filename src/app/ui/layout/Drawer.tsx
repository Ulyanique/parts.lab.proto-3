import clsx from "clsx";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { button } from "../styles";
import { MEDIA, useMediaQuery } from "../useMediaQuery";
import { focusables, trapTarget } from "./focusTrap";

export interface DrawerProps {
  side: "left" | "right";
  /** Открыта ли панель на узком экране. На широком панель видна всегда. */
  open: boolean;
  onClose: () => void;
  title: string;
  /** CSS-селектор элемента, получающего фокус при открытии (по умолчанию — первый доступный). */
  initialFocus?: string;
  children: ReactNode;
}

/**
 * Боковая панель: на широком экране (≥ 1024 px) — колонка сетки, на узком — выдвижная
 * панель поверх вьюпорта с затемнением. Закрывается касанием фона, кнопкой или Esc.
 *
 * Открытая выдвижная панель ведёт себя как модальный диалог: фокус переходит внутрь, Tab и Shift+Tab
 * не выходят за её пределы, при закрытии фокус возвращается туда, откуда панель открыли
 * (рекомендация proto-4 de5dc43 и proto-1 b277da4). На широком экране это обычная колонка.
 */
export function Drawer({ side, open, onClose, title, initialFocus, children }: DrawerProps) {
  const wide = useMediaQuery(MEDIA.lg);
  const overlay = !wide && open;
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, onClose]);

  // Фокус внутрь при открытии и обратно при закрытии (если тот элемент ещё в документе).
  useEffect(() => {
    if (!overlay) return;
    const panel = ref.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (panel && !panel.contains(document.activeElement)) {
      const preferred = initialFocus ? panel.querySelector<HTMLElement>(initialFocus) : null;
      (preferred ?? focusables(panel)[0] ?? panel).focus();
    }
    return () => {
      // Не уводить фокус, если пользователь уже перешёл в другое место; после `inert` браузер
      // переносит фокус из панели на body — этот случай тоже считается «фокус был в панели».
      const active = document.activeElement;
      const lost = !active || active === document.body || !!panel?.contains(active);
      if (opener?.isConnected && lost) opener.focus();
    };
  }, [overlay, initialFocus]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!overlay || e.key !== "Tab") return;
    const target = trapTarget(focusables(e.currentTarget), document.activeElement, e.shiftKey);
    if (target) {
      e.preventDefault();
      target.focus();
    }
  };

  return (
    <>
      {overlay && <div className="fixed inset-0 z-30 bg-scrim" onClick={onClose} aria-hidden="true" />}
      <aside
        ref={ref}
        aria-label={title}
        role={overlay ? "dialog" : undefined}
        aria-modal={overlay || undefined}
        tabIndex={overlay ? -1 : undefined}
        onKeyDown={onKeyDown}
        inert={!wide && !open}
        className={clsx(
          "flex min-h-0 flex-col border-line bg-panel",
          side === "left" ? "border-r" : "border-l",
          !wide && [
            "fixed inset-y-0 z-40 w-[min(88vw,var(--lab-size-drawer-max))] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] transition-transform duration-200 motion-reduce:transition-none",
            side === "left" ? "left-0 pl-[env(safe-area-inset-left)]" : "right-0 pr-[env(safe-area-inset-right)]",
            open ? "translate-x-0" : side === "left" ? "-translate-x-full" : "translate-x-full",
          ],
        )}
      >
        {!wide && (
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="font-mono text-label uppercase tracking-label text-ink-faint">{title}</span>
            <button className={button} onClick={onClose} aria-label={`Закрыть: ${title}`}>
              ×
            </button>
          </div>
        )}
        {children}
      </aside>
    </>
  );
}
