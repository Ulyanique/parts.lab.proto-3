import { useState, type RefObject } from "react";
import { errorMessage } from "@/shared/errorMessage";
import type { Viewer } from "@/viewer";
import { download, EXPORT_OPTIONS, exportModel, safeName, type ExportKind } from "@/viewer/export";
import { useBuild } from "../../build/BuildProvider";
import { usePart } from "../../store/StoreProvider";
import { button } from "../styles";

export interface HeaderProps {
  viewerRef: RefObject<Viewer | null>;
}

/** Шапка приложения: название и экспорт модели. */
export function Header({ viewerRef }: HeaderProps) {
  const { model } = useBuild();
  const part = usePart();
  const result = model?.report;
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const exportGeometry = async (kind: ExportKind) => {
    const root = viewerRef.current?.exportRoot();
    if (!root || !result) return;
    setExporting(kind);
    setFailure(null);
    try {
      await exportModel(root, kind, result.designation);
    } catch (e) {
      setFailure(`Ошибка экспорта: ${errorMessage(e)}`);
    } finally {
      setExporting(null);
    }
  };

  const exportJson = () => {
    if (!part || !result) return;
    const data = { ...part, _params: result.params };
    download(JSON.stringify(data, null, 2), `${safeName(part.id)}.json`, "application/json");
  };

  return (
    <header className="col-span-3 flex items-center justify-between border-b border-line bg-panel px-4">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[13px] font-semibold tracking-[0.28em] text-hi">PARTGEN</span>
        <span className="font-mono text-[10px] tracking-wider text-dim">ПРОЦЕДУРНЫЙ ГЕНЕРАТОР СТАНДАРТНЫХ ДЕТАЛЕЙ · ISO · DIN · ГОСТ</span>
      </div>
      <div className="flex items-center gap-1.5">
        {failure && <span className="mr-2 max-w-[40ch] truncate font-mono text-[10px] text-red-400">{failure}</span>}
        <span className="mr-1 font-mono text-[10px] tracking-wider text-dim">ЭКСПОРТ</span>
        {EXPORT_OPTIONS.map((o) => (
          <button key={o.kind} className={button} title={o.hint} disabled={!result || exporting !== null} onClick={() => exportGeometry(o.kind)}>
            {exporting === o.kind ? "…" : o.label}
          </button>
        ))}
        <button className={button} title="Описание детали с параметрами" disabled={!result} onClick={exportJson}>
          JSON
        </button>
      </div>
    </header>
  );
}
