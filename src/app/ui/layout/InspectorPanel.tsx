import { useMemo, type RefObject } from "react";
import clsx from "clsx";
import type { Viewer } from "@/viewer";
import { useBuild } from "../../build/BuildProvider";
import { useAppState, useDispatch, usePart, usePartParams } from "../../store/StoreProvider";
import { BOLT_PAIR } from "../../interop/boltPair";
import { BoltPairPanel } from "../inspector/BoltPairPanel";
import { BuildContent } from "../inspector/BuildContent";
import { JsonTab } from "../inspector/JsonTab";
import { MaterialImportPanel } from "../inspector/MaterialImportPanel";
import { PartHeader } from "../inspector/PartHeader";
import { TabBar } from "../inspector/TabBar";
import { MEDIA, useMediaQuery } from "../useMediaQuery";
import { Drawer } from "./Drawer";
import { ExportButtons } from "./ExportButtons";

export interface InspectorPanelProps {
  viewerRef: RefObject<Viewer | null>;
}

/** Правая панель: сведения о детали, параметры, размеры, состав и JSON-описание. */
export function InspectorPanel({ viewerRef }: InspectorPanelProps) {
  const { tab, partId, custom, overrides, panel } = useAppState();
  const roomy = useMediaQuery(MEDIA.md);
  const dispatch = useDispatch();
  const part = usePart();
  const params = usePartParams();
  const { model } = useBuild();
  const text = useMemo(() => (part ? JSON.stringify(part, null, 2) : ""), [part]);

  return (
    <Drawer side="right" title="Деталь" open={panel === "inspector"} onClose={() => dispatch({ type: "setPanel", panel: null })}>
      {!roomy && <ExportButtons viewerRef={viewerRef} className="border-b border-line px-4 py-2" />}
      {part && (
        <PartHeader
          part={part}
          custom={!!custom[partId]}
          modified={!!overrides[partId]}
          onRemove={() => dispatch({ type: "removePart", id: partId })}
        />
      )}
      <TabBar active={tab} onSelect={(t) => dispatch({ type: "setTab", tab: t })} />
      <div className={clsx("min-h-0 flex-1 px-4 py-4", tab === "json" ? "overflow-hidden" : "overflow-y-auto")}>
        {tab === "json" ? (
          part && (
            <JsonTab
              partId={partId}
              text={text}
              modified={!!overrides[partId]}
              onApply={(def) => dispatch({ type: "setOverride", id: partId, def })}
              onReset={() => dispatch({ type: "clearOverride", id: partId })}
            />
          )
        ) : (
          <BuildContent
            tab={tab}
            canReset={Object.keys(params).length > 0}
            onParam={(paramId, value) => dispatch({ type: "setParam", partId, paramId, value })}
            onReset={() => dispatch({ type: "resetParams", partId })}
          />
        )}
        {tab === "params" && partId === BOLT_PAIR.partId && <BoltPairPanel />}
        {tab === "params" && <MaterialImportPanel />}
      </div>
      <div className="border-t border-line px-4 py-2 font-mono text-label leading-relaxed text-ink-faint">
        Единицы — мм · плотность по материалу · экспорт в CAD-ориентации (Z вверх)
        {model ? "" : " · геометрия строится в фоновом потоке"}
      </div>
    </Drawer>
  );
}
