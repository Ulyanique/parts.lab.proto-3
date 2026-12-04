import { useMemo, useRef, useState } from "react";
import { filterParts, GROUP_ORDER, groupParts } from "@/catalog";
import { useAppState, useCatalog, useDispatch } from "../../store/StoreProvider";
import { parseImport } from "../catalog/importParts";
import { PartList } from "../catalog/PartList";
import { button } from "../styles";
import { Drawer } from "./Drawer";

/** Левая панель: поиск и список деталей каталога, импорт описаний. */
export function CatalogPanel() {
  const { partId, query, panel } = useAppState();
  const dispatch = useDispatch();
  const { catalog, skipped } = useCatalog();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const groups = useMemo(() => groupParts(filterParts(Object.values(catalog.parts), query), GROUP_ORDER), [catalog, query]);
  const total = Object.keys(catalog.parts).length;
  const found = groups.reduce((n, g) => n + g.items.length, 0);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    const result = parseImport(await file.text());
    if (result.ok) {
      dispatch({ type: "importParts", parts: result.parts, params: result.params });
      setImportError(null);
    } else {
      setImportError(result.error);
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <Drawer side="left" title="Каталог" initialFocus="input" open={panel === "catalog"} onClose={() => dispatch({ type: "setPanel", panel: null })}>
      <div className="border-b border-line p-3">
        <input
          value={query}
          onChange={(e) => dispatch({ type: "setQuery", query: e.target.value })}
          placeholder="Поиск: ISO 4014, DIN 931, 6205…"
          aria-label="Поиск деталей"
          type="search"
          className="h-7 w-full border border-line2 bg-bg px-2 font-mono text-[11px] text-hi outline-none placeholder:text-dim focus:border-mute pointer-coarse:h-11 pointer-coarse:text-[16px]"
        />
        {importError && <div className="mt-2 font-mono text-[10px] leading-snug text-red-400">{importError}</div>}
        {skipped.length > 0 && (
          <div className="mt-2 font-mono text-[10px] leading-snug text-warn">Пропущены из-за ошибки наследования: {skipped.join(", ")}</div>
        )}
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto pb-3">
        <PartList groups={groups} selectedId={partId} onSelect={(id) => dispatch({ type: "selectPart", id })} />
      </nav>
      <div className="flex items-center justify-between border-t border-line px-3 py-2">
        <span className="font-mono text-[10px] text-dim">{query.trim() ? `${found} из ${total} поз.` : `${total} поз.`}</span>
        <button className={button} onClick={() => fileRef.current?.click()}>
          + json
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void importFile(e.target.files?.[0])} />
      </div>
    </Drawer>
  );
}
