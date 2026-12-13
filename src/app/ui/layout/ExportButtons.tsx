import clsx from "clsx";
import { useState, type RefObject } from "react";
import { errorMessage } from "@/shared/errorMessage";
import type { Viewer } from "@/viewer";
import { download, EXPORT_OPTIONS, exportModel, safeName, type ExportKind } from "@/viewer/export";
import { useBuild } from "../../build/BuildProvider";
import { usePart } from "../../store/StoreProvider";
import { button } from "../styles";
import { ShareButton } from "./ShareButton";

export interface ExportButtonsProps {
  viewerRef: RefObject<Viewer | null>;
  className?: string;
}

/** Ссылка на деталь, экспорт модели (STL, OBJ, GLB) и описания детали (JSON). */
export function ExportButtons({ viewerRef, className }: ExportButtonsProps) {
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
    <div className={clsx("flex flex-wrap items-center gap-1.5", className)}>
      {failure && <span className="mr-2 max-w-[40ch] truncate font-mono text-label text-danger">{failure}</span>}
      <ShareButton />
      <span className="ml-1 mr-1 font-mono text-label tracking-label text-ink-faint">ЭКСПОРТ</span>
      {EXPORT_OPTIONS.map((o) => (
        <button key={o.kind} className={button} title={o.hint} disabled={!result || exporting !== null} onClick={() => exportGeometry(o.kind)}>
          {exporting === o.kind ? "…" : o.label}
        </button>
      ))}
      <button className={button} title="Описание детали с параметрами" disabled={!result} onClick={exportJson}>
        JSON
      </button>
    </div>
  );
}
