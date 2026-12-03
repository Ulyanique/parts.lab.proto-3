import type { RefObject } from "react";
import type { Viewer } from "@/viewer";
import { useDispatch } from "../../store/StoreProvider";
import { button } from "../styles";
import { MEDIA, useMediaQuery } from "../useMediaQuery";
import { ExportButtons } from "./ExportButtons";

export interface HeaderProps {
  viewerRef: RefObject<Viewer | null>;
}

/**
 * Шапка приложения: название и экспорт. На узком экране — кнопки выдвижных панелей,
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
        <span className="font-mono text-[13px] font-semibold tracking-[0.28em] text-hi">PARTGEN</span>
        <span className="hidden truncate font-mono text-[10px] tracking-wider text-dim xl:inline">
          ПРОЦЕДУРНЫЙ ГЕНЕРАТОР СТАНДАРТНЫХ ДЕТАЛЕЙ · ISO · DIN · ГОСТ
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        {roomy && <ExportButtons viewerRef={viewerRef} />}
        {!wide && (
          <button className={button} onClick={() => dispatch({ type: "setPanel", panel: "inspector" })} aria-label="Открыть параметры детали">
            Деталь ›
          </button>
        )}
      </div>
    </header>
  );
}
