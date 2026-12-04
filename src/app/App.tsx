import { useRef } from "react";
import type { Viewer } from "@/viewer";
import { BuildProvider } from "./build/BuildProvider";
import { ErrorBoundary } from "./ErrorBoundary";
import { KeyboardShortcuts } from "./ui/hotkeys/KeyboardShortcuts";
import { StoreProvider } from "./store/StoreProvider";
import { CatalogPanel } from "./ui/layout/CatalogPanel";
import { Header } from "./ui/layout/Header";
import { InspectorPanel } from "./ui/layout/InspectorPanel";
import { ViewportPanel } from "./ui/layout/ViewportPanel";

/**
 * Каркас приложения: провайдеры состояния и построения, затем три панели.
 * На широком экране панели — колонки сетки, на узком — выдвижные (см. `Drawer`).
 */
export default function App() {
  const viewerRef = useRef<Viewer | null>(null);
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BuildProvider>
          <div className="grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[var(--lab-size-panel-start-lg)_minmax(0,1fr)_var(--lab-size-panel-end-lg)] xl:grid-cols-[var(--lab-size-panel-start)_minmax(0,1fr)_var(--lab-size-panel-end)]">
            <Header viewerRef={viewerRef} />
            <CatalogPanel />
            <ViewportPanel viewerRef={viewerRef} />
            <InspectorPanel viewerRef={viewerRef} />
            <KeyboardShortcuts viewerRef={viewerRef} />
          </div>
        </BuildProvider>
      </StoreProvider>
    </ErrorBoundary>
  );
}
