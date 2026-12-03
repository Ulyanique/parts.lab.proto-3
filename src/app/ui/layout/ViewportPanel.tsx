import type { RefObject } from "react";
import type { Viewer } from "@/viewer";
import { useBuild } from "../../build/BuildProvider";
import { fmtDuration, fmtInt, fmtMassText } from "../../format";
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
  const stats = report && model ? `${fmtInt(report.triangles)} △  ·  ${fmtMassText(report.mass)}  ·  ${fmtDuration(model.ms)}` : "";

  return (
    <main className="relative min-h-0 min-w-0 viewport-bg">
      <Viewport viewerRef={viewerRef} />

      <div className="pointer-events-none absolute left-4 top-3 font-mono text-[10px] tracking-wider text-mute">
        <div className="text-dim">{part?.std}</div>
        <div className="mt-0.5 text-[11px] text-ink">{report?.designation}</div>
      </div>

      {busy && (
        <div className="pointer-events-none absolute right-4 top-3 font-mono text-[10px] tracking-widest text-acc blink">ПОСТРОЕНИЕ…</div>
      )}
      {error && (
        <div className="absolute bottom-14 left-4 right-4 border border-red-500/50 bg-black/70 px-3 py-2 font-mono text-[11px] text-red-300">
          {error}
        </div>
      )}

      <ViewToolbar viewerRef={viewerRef} canExplode={explode} />

      <div className="pointer-events-none absolute bottom-3 right-4 font-mono text-[10px] tracking-wider text-dim">{stats}</div>
    </main>
  );
}
