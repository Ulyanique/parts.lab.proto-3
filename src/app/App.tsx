import { useRef } from "react";
import type { Viewer } from "@/viewer";
import { BuildProvider } from "./build/BuildProvider";
import { ErrorBoundary } from "./ErrorBoundary";
import { StoreProvider } from "./store/StoreProvider";
import { CatalogPanel } from "./ui/layout/CatalogPanel";
import { Header } from "./ui/layout/Header";
import { InspectorPanel } from "./ui/layout/InspectorPanel";
import { ViewportPanel } from "./ui/layout/ViewportPanel";

/** Каркас приложения: провайдеры состояния и построения, затем три панели. */
export default function App() {
  const viewerRef = useRef<Viewer | null>(null);
  return (
    <ErrorBoundary>
      <StoreProvider>
        <BuildProvider>
          <div className="grid h-full grid-cols-[252px_minmax(0,1fr)_330px] grid-rows-[40px_minmax(0,1fr)]">
            <Header viewerRef={viewerRef} />
            <CatalogPanel />
            <ViewportPanel viewerRef={viewerRef} />
            <InspectorPanel />
          </div>
        </BuildProvider>
      </StoreProvider>
    </ErrorBoundary>
  );
}
