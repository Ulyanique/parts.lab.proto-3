import type { RefObject } from "react";
import type { Viewer } from "@/viewer";
import { useDispatch } from "../../store/StoreProvider";
import { button } from "../styles";
import { MEDIA, useMediaQuery } from "../useMediaQuery";
import { ThemeButton } from "../theme/ThemeButton";
import { ExportButtons } from "./ExportButtons";

export interface HeaderProps {
  viewerRef: RefObject<Viewer | null>;
}

/**
 * Шапка приложения: название, экспорт и переключатель темы. На узком экране — кнопки выдвижных панелей,
 * а экспорт переезжает в панель детали.
 */
export function Header({ viewerRef }: HeaderProps) {
  const dispatch = useDispatch();
  const wide = useMediaQuery(MEDIA.lg);
  const roomy = useMediaQuery(MEDIA.md);

  return (
    <header className="col-span-full flex min-h-10 items-center justify-between gap-2 border-b border-line bg-panel px-[max(0.75rem,env(safe-area-inset-left))] pt-[env(safe-area-inset-top)]">
      <div className="flex min-w-0 items-center gap-3">
        {!wide && (
          <button className={button} onClick={() => dispatch({ type: "setPanel", panel: "catalog" })} aria-label="Открыть каталог">
            Каталог
          </button>
        )}
        <span className="font-mono text-value font-semibold tracking-brand text-ink-strong">PARTGEN</span>
        <span className="hidden truncate font-mono text-label tracking-label text-ink-faint xl:inline">
          ПРОЦЕДУРНЫЙ ГЕНЕРАТОР СТАНДАРТНЫХ ДЕТАЛЕЙ · ISO · DIN · ГОСТ
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        {roomy && <ExportButtons viewerRef={viewerRef} />}
        <ThemeButton />
        {!wide && (
          <button className={button} onClick={() => dispatch({ type: "setPanel", panel: "inspector" })} aria-label="Деталь: открыть параметры">
            Деталь <span aria-hidden="true">›</span>
          </button>
        )}
      </div>
    </header>
  );
}
