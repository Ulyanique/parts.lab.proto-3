import clsx from "clsx";
import { useEffect, type ReactNode } from "react";
import { button } from "../styles";
import { MEDIA, useMediaQuery } from "../useMediaQuery";

export interface DrawerProps {
  side: "left" | "right";
  /** Открыта ли панель на узком экране. На широком панель видна всегда. */
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/**
 * Боковая панель: на широком экране (≥ 1024 px) — колонка сетки, на узком — выдвижная
 * панель поверх вьюпорта с затемнением. Закрывается касанием фона, кнопкой или Esc.
 */
export function Drawer({ side, open, onClose, title, children }: DrawerProps) {
  const wide = useMediaQuery(MEDIA.lg);
  const overlay = !wide && open;

  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlay, onClose]);

  return (
    <>
      {overlay && <div className="fixed inset-0 z-30 bg-black/60" onClick={onClose} aria-hidden="true" />}
      <aside
        aria-label={title}
        inert={!wide && !open}
        className={clsx(
          "flex min-h-0 flex-col border-line bg-panel",
          side === "left" ? "border-r" : "border-l",
          !wide && [
            "fixed inset-y-0 z-40 w-[min(88vw,360px)] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl transition-transform duration-200 motion-reduce:transition-none",
            side === "left" ? "left-0 pl-[env(safe-area-inset-left)]" : "right-0 pr-[env(safe-area-inset-right)]",
            open ? "translate-x-0" : side === "left" ? "-translate-x-full" : "translate-x-full",
          ],
        )}
      >
        {!wide && (
          <div className="flex items-center justify-between border-b border-line px-3 py-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-dim">{title}</span>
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
