import clsx from "clsx";
import type { KeyboardEvent } from "react";
import type { Tab } from "../../store/types";
import { TABS } from "./tabs";

export interface TabBarProps {
  active: Tab;
  onSelect: (tab: Tab) => void;
}

/** Переключатель вкладок инспектора (LABS UI-24): стрелки ← → и Home / End переключают вкладки. */
export function TabBar({ active, onSelect }: TabBarProps) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((t) => t.id === active);
    const last = TABS.length - 1;
    const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onSelect(TABS[next].id);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className="flex border-b border-line" role="tablist" aria-label="Разделы детали" onKeyDown={onKeyDown}>
      {TABS.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={t.id === active}
          tabIndex={t.id === active ? 0 : -1}
          className={clsx(
            "h-field min-w-0 flex-1 truncate border-b-2 px-1 font-mono text-label uppercase tracking-normal transition-colors pointer-coarse:h-touch",
            t.id === active ? "border-accent text-ink-strong" : "border-transparent text-ink-faint hover:text-ink-muted"
          )}
          onClick={() => onSelect(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
