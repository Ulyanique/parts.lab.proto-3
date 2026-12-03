import clsx from "clsx";
import type { Tab } from "../../store/types";
import { TABS } from "./tabs";

export interface TabBarProps {
  active: Tab;
  onSelect: (tab: Tab) => void;
}

/** Переключатель вкладок инспектора. */
export function TabBar({ active, onSelect }: TabBarProps) {
  return (
    <div className="flex border-b border-line" role="tablist">
      {TABS.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === active}
          className={clsx(
            "h-8 min-w-0 flex-1 truncate border-b-2 px-1 font-mono text-[10px] uppercase tracking-normal transition-colors pointer-coarse:h-11 xl:tracking-wider",
            t.id === active ? "border-hi text-hi" : "border-transparent text-dim hover:text-mute"
          )}
          onClick={() => onSelect(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
