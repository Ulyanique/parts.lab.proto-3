import { useBuild } from "../../build/BuildProvider";
import type { Tab } from "../../store/types";
import { BomTable } from "../tables/BomTable";
import { DimsTable } from "../tables/DimsTable";
import { ParamsTab } from "./ParamsTab";

export interface BuildContentProps {
  tab: Exclude<Tab, "json">;
  onParam: (id: string, value: any) => void;
  onReset: () => void;
  canReset: boolean;
}

/** Содержимое вкладок инспектора, зависящее от результата построения. */
export function BuildContent({ tab, onParam, onReset, canReset }: BuildContentProps) {
  const { model, status, error } = useBuild();
  const result = model?.report;
  if (error) {
    return (
      <div className="border-l-2 border-danger/60 pl-2.5 font-mono text-small leading-relaxed text-danger">
        <div className="mb-1 uppercase tracking-label text-danger">Построение не удалось</div>
        {error}
      </div>
    );
  }
  if (!result) return <div className="text-ink-muted">{status === "idle" ? "Подготовка…" : "Расчёт…"}</div>;
  if (tab === "dims") return <DimsTable r={result} />;
  if (tab === "bom") return <BomTable r={result} />;
  return <ParamsTab r={result} onParam={onParam} onReset={onReset} canReset={canReset} />;
}
