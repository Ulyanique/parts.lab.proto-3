import clsx from "clsx";
import { primaryStandard, type CatalogGroup } from "@/catalog";
import type { PartDef } from "@/engine";
import { button } from "../styles";

export interface PartListProps {
  groups: CatalogGroup[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** Сброс поиска для пустого результата (LABS UI-25). */
  onReset?: () => void;
}

/** Список деталей каталога по группам. */
export function PartList({ groups, selectedId, onSelect, onReset }: PartListProps) {
  if (groups.length === 0)
    return (
      <div className="flex flex-col items-start gap-2 px-3 pt-4 text-ink-muted">
        Ничего не найдено
        {onReset && (
          <button className={button} onClick={onReset}>
            Сбросить поиск
          </button>
        )}
      </div>
    );
  return (
    <>
      {groups.map((g) => (
        <div key={g.id}>
          <div className="px-3 pb-1 pt-4 font-mono text-label uppercase tracking-label text-ink-faint">{g.name}</div>
          {g.items.map((p: PartDef) => (
            <button
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={clsx(
                "block w-full touch-manipulation border-l-2 px-3 py-1.5 text-left transition-colors pointer-coarse:py-3",
                p.id === selectedId ? "border-accent bg-raise" : "border-transparent hover:bg-raise/60"
              )}
            >
              <div className={clsx("font-mono text-small", p.id === selectedId ? "text-ink-strong" : "text-ink")}>{primaryStandard(p)?.code ?? p.id}</div>
              <div className="truncate text-small text-ink-muted">{p.title ?? p.id}</div>
            </button>
          ))}
        </div>
      ))}
    </>
  );
}
