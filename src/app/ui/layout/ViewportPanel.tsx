import type { RefObject } from "react";
import { primaryStandard } from "@/catalog";
import type { Viewer } from "@/viewer";
import { useBuild } from "../../build/BuildProvider";
import { NBSP, fmtDuration, fmtInt, fmtMassText } from "../../format";
import { usePart } from "../../store/StoreProvider";
import { Viewport } from "../viewport/Viewport";
import { ViewToolbar } from "../viewport/ViewToolbar";

export interface ViewportPanelProps {
  viewerRef: RefObject<Viewer | null>;
}

/** Центральная панель: сцена, обозначение, индикатор построения, ошибки и статистика. */
export function ViewportPanel({ viewerRef }: ViewportPanelProps) {
  const { model, status, error, explode } = useBuild();
  const part = usePart();
  const report = model?.report;
  const busy = status === "pending" || status === "building";
  const stats = report && model ? `${fmtInt(report.triangles)}${NBSP}треуг.  ·  ${fmtMassText(report.mass)}  ·  ${fmtDuration(model.ms)}` : "";

  return (
    <main className="relative min-h-0 min-w-0 viewport-bg">
      <Viewport viewerRef={viewerRef} />

      {/* Подписи: на узком экране — одним столбцом слева, на широком — по углам. */}
      <div className="pointer-events-none absolute inset-x-3 top-2 flex flex-col gap-1 font-mono text-label tracking-label text-ink-muted md:inset-x-4 md:top-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="text-ink-faint">{part && primaryStandard(part)?.code}</div>
          <div className="mt-0.5 break-words text-small text-ink">{report?.designation}</div>
        </div>
        <div className="flex flex-col gap-0.5 md:items-end">
          {busy && <div className="tracking-label text-accent blink">ПОСТРОЕНИЕ…</div>}
          <div className="text-ink-faint">{stats}</div>
        </div>
      </div>

      {error && (
        <div className="absolute bottom-28 left-3 right-3 border border-danger/60 bg-scrim px-3 py-2 font-mono text-small text-danger md:bottom-14 md:left-4 md:right-4">
          {error}
        </div>
      )}

      <ViewToolbar viewerRef={viewerRef} canExplode={explode} />
    </main>
  );
}
