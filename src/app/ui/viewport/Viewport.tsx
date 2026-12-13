import { useEffect, useRef, type RefObject } from "react";
import { BASE_CATALOG, withUserMaterials } from "@/catalog";
import { Viewer } from "@/viewer";
import { useBuild } from "../../build/BuildProvider";
import { useAppState } from "../../store/StoreProvider";

export interface ViewportProps {
  viewerRef: RefObject<Viewer | null>;
}

/**
 * Область рендера: создаёт вьюер и синхронизирует его с состоянием приложения.
 * Камера возвращается к изометрии при смене детали и сохраняет ракурс при пересчёте.
 */
export function Viewport({ viewerRef }: ViewportProps) {
  const host = useRef<HTMLDivElement>(null);
  const { model, partId } = useBuild();
  const { view, materials } = useAppState();
  const shownPart = useRef<string | null>(null);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const viewer = new Viewer(container, BASE_CATALOG.materials);
    viewerRef.current = viewer;
    return () => {
      viewer.dispose();
      viewerRef.current = null;
    };
  }, [viewerRef]);

  // До установки модели: пересобранная модель сразу получает материалы нового набора.
  useEffect(() => {
    viewerRef.current?.setMaterials(withUserMaterials(materials));
  }, [materials, viewerRef]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const refit = shownPart.current !== partId;
    shownPart.current = partId;
    viewer.setModel(model?.group ?? null, refit);
  }, [model, partId, viewerRef]);

  useEffect(() => {
    viewerRef.current?.setExplode(view.explode);
  }, [view.explode, model, viewerRef]);

  useEffect(() => {
    viewerRef.current?.setWireframe(view.wire);
  }, [view.wire, viewerRef]);

  useEffect(() => {
    viewerRef.current?.setAutoRotate(view.rotate);
  }, [view.rotate, viewerRef]);

  return <div ref={host} className="absolute inset-0" />;
}
