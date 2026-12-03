import clsx from "clsx";
import type { RefObject } from "react";
import type { ViewName, Viewer } from "@/viewer";
import { useAppState, useDispatch } from "../../store/StoreProvider";
import { activeButton, button } from "../styles";

const VIEWS: { id: ViewName; label: string }[] = [
  { id: "iso", label: "ISO" },
  { id: "front", label: "ФРОНТ" },
  { id: "right", label: "ПРАВО" },
  { id: "top", label: "СВЕРХУ" },
];

export interface ViewToolbarProps {
  viewerRef: RefObject<Viewer | null>;
  /** Есть ли в модели компоненты с разнесением. */
  canExplode: boolean;
}

/** Панель управления видом: стандартные виды, каркас, вращение, разнесение. */
export function ViewToolbar({ viewerRef, canExplode }: ViewToolbarProps) {
  const { view } = useAppState();
  const dispatch = useDispatch();
  const setView = (patch: Partial<typeof view>) => dispatch({ type: "setView", view: patch });

  return (
    <div className="absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-wrap items-center gap-1.5 md:inset-x-auto md:left-4 md:bottom-3">
      {VIEWS.map((v) => (
        <button key={v.id} className={button} onClick={() => viewerRef.current?.setView(v.id)}>
          {v.label}
        </button>
      ))}
      <span className="mx-1 h-4 w-px bg-line2" />
      <button className={clsx(button, view.wire && activeButton)} onClick={() => setView({ wire: !view.wire })}>
        КАРКАС
      </button>
      <button className={clsx(button, view.rotate && activeButton)} onClick={() => setView({ rotate: !view.rotate })}>
        ВРАЩЕНИЕ
      </button>
      {canExplode && (
        <>
          <span className="mx-1 h-4 w-px bg-line2" />
          <label className="font-mono text-[10px] tracking-wider text-mute" htmlFor="explode">
            РАЗНЕСЕНИЕ
          </label>
          <input
            id="explode"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={view.explode}
            onChange={(e) => setView({ explode: Number(e.target.value) })}
            className="w-28 pointer-coarse:w-40"
          />
        </>
      )}
    </div>
  );
}
