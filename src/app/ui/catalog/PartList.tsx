import clsx from "clsx";
import { primaryStandard, type CatalogGroup } from "@/catalog";
import type { PartDef } from "@/engine";

export interface PartListProps {
  groups: CatalogGroup[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Список деталей каталога по группам. */
export function PartList({ groups, selectedId, onSelect }: PartListProps) {
  if (groups.length === 0) return <div className="px-3 pt-4 text-mute">Ничего не найдено</div>;
  return (
    <>
      {groups.map((g) => (
        <div key={g.id}>
          <div className="px-3 pb-1 pt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-dim">{g.name}</div>
          {g.items.map((p: PartDef) => (
            <button
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={clsx(
                "block w-full touch-manipulation border-l-2 px-3 py-1.5 text-left transition-colors pointer-coarse:py-3",
                p.id === selectedId ? "border-acc bg-raise" : "border-transparent hover:bg-raise/60"
              )}
            >
              <div className={clsx("font-mono text-[11px]", p.id === selectedId ? "text-hi" : "text-ink")}>{primaryStandard(p)?.code ?? p.id}</div>
              <div className="truncate text-[11px] text-mute">{p.title ?? p.id}</div>
            </button>
          ))}
        </div>
      ))}
    </>
  );
}
