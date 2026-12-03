import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { catalog as baseCatalog, GROUPS, GROUP_ORDER, DEFAULT_PART } from "./catalog";
import { resolveExtends } from "./catalog/extend";
import { buildPart, BuildResult, Catalog } from "./engine/build";
import type { Viewer } from "./viewer/Viewer";
import { exportModel, download, safeName, ExportKind } from "./viewer/export";
import Viewport from "./components/Viewport";
import { ParamField, DimsTable, BomTable, JsonEditor, fmtMass } from "./components/Controls";

type Tab = "params" | "dims" | "bom" | "json";
const TABS: { id: Tab; label: string }[] = [
  { id: "params", label: "Параметры" },
  { id: "dims", label: "Размеры" },
  { id: "bom", label: "Состав" },
  { id: "json", label: "JSON" },
];

export default function App() {
  const [id, setId] = useState(DEFAULT_PART);
  const [store, setStore] = useState<Record<string, Record<string, any>>>({});
  const [overrides, setOverrides] = useState<Record<string, any>>({});
  const [custom, setCustom] = useState<Record<string, any>>({});
  const [tab, setTab] = useState<Tab>("params");
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<BuildResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wire, setWire] = useState(false);
  const [rotate, setRotate] = useState(false);
  const [explode, setExplode] = useState(0);
  const [exporting, setExporting] = useState<ExportKind | null>(null);
  const viewerRef = useRef<Viewer | null>(null);
  const explodeRef = useRef(0);
  const lastId = useRef<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  const cat: Catalog = useMemo(() => {
    const extra = Object.keys(custom).length ? resolveExtends({ ...baseCatalog.parts, ...custom }) : baseCatalog.parts;
    const parts: Record<string, any> = { ...baseCatalog.parts, ...extra };
    for (const k of Object.keys(custom)) parts[k] = extra[k];
    return { ...baseCatalog, parts: { ...parts, ...overrides } };
  }, [custom, overrides]);

  const def = cat.parts[id];
  const params = store[id] ?? {};
  const paramsKey = JSON.stringify(params);

  explodeRef.current = explode;

  // построение геометрии
  useEffect(() => {
    if (!def) return;
    setBusy(true);
    const t = setTimeout(() => {
      try {
        const res = buildPart(def, params, cat);
        const refit = lastId.current !== id;
        lastId.current = id;
        viewerRef.current?.setModel(res.group, refit);
        viewerRef.current?.setExplode(explodeRef.current);
        setResult(res);
        setError(null);
      } catch (e: any) {
        console.error(e);
        setError(e?.message ?? String(e));
      }
      setBusy(false);
    }, 40);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, paramsKey, def, cat]);

  const hasExplode = useMemo(() => {
    let f = false;
    result?.group.traverse((o) => {
      const e = o.userData.explode as number[] | undefined;
      if (e && (e[0] || e[1] || e[2])) f = true;
    });
    return f;
  }, [result]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(cat.parts).filter((p: any) => {
      if (!q) return true;
      return [p.title, p.subtitle, p.std, p.id, ...(p.eq ?? [])].join(" ").toLowerCase().includes(q);
    });
    const keys = [...GROUP_ORDER, ...Array.from(new Set(list.map((p: any) => p.group))).filter((g) => !GROUP_ORDER.includes(g as string))];
    return keys
      .map((g) => ({ id: g as string, name: GROUPS[g as string] ?? "Пользовательские", items: list.filter((p: any) => p.group === g) }))
      .filter((g) => g.items.length);
  }, [cat, query]);

  const setParam = (pid: string, v: any) => setStore((s) => ({ ...s, [id]: { ...(s[id] ?? {}), [pid]: v } }));

  const doExport = async (kind: ExportKind) => {
    const v = viewerRef.current;
    const root = v?.exportRoot();
    if (!root || !result) return;
    setExporting(kind);
    try {
      await exportModel(root, kind, result.designation);
    } catch (e: any) {
      setError("Ошибка экспорта: " + (e?.message ?? e));
    }
    setExporting(null);
  };

  const exportJson = () => {
    if (!result) return;
    const out = { ...def, _params: result.params };
    download(JSON.stringify(out, null, 2), `${safeName(def.id)}.json`, "application/json");
  };

  const importFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      const list = Array.isArray(d) ? d : [d];
      const add: Record<string, any> = {};
      for (const p of list) {
        if (!p.id) throw new Error("В описании детали отсутствует поле id");
        add[p.id] = p;
      }
      setCustom((c) => ({ ...c, ...add }));
      setId(list[0].id);
      setError(null);
    } catch (e: any) {
      setError("Импорт: " + (e?.message ?? e));
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const defText = useMemo(() => (def ? JSON.stringify(def, null, 2) : ""), [def]);
  const applyJson = (t: string) => {
    try {
      const d = JSON.parse(t);
      d.id = id;
      setOverrides((o) => ({ ...o, [id]: d }));
      setJsonError(null);
    } catch (e: any) {
      setJsonError(String(e?.message ?? e));
    }
  };

  const btn =
    "h-6 border border-line2 px-2.5 font-mono text-[10px] uppercase tracking-wider text-mute transition-colors enabled:hover:border-hi enabled:hover:text-hi disabled:opacity-40";

  return (
    <div className="grid h-full grid-cols-[252px_minmax(0,1fr)_330px] grid-rows-[40px_minmax(0,1fr)]">
      {/* header */}
      <header className="col-span-3 flex items-center justify-between border-b border-line bg-panel px-4">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-[13px] font-semibold tracking-[0.28em] text-hi">PARTGEN</span>
          <span className="font-mono text-[10px] tracking-wider text-dim">ПРОЦЕДУРНЫЙ ГЕНЕРАТОР СТАНДАРТНЫХ ДЕТАЛЕЙ · ISO · DIN · ГОСТ</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="mr-1 font-mono text-[10px] tracking-wider text-dim">ЭКСПОРТ</span>
          {(["stl", "obj", "glb"] as ExportKind[]).map((k) => (
            <button key={k} className={btn} disabled={!result || exporting !== null} onClick={() => doExport(k)}>
              {exporting === k ? "…" : k}
            </button>
          ))}
          <button className={btn} disabled={!result} onClick={exportJson}>
            json
          </button>
        </div>
      </header>

      {/* catalog */}
      <aside className="flex min-h-0 flex-col border-r border-line bg-panel">
        <div className="border-b border-line p-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск: ISO 4014, DIN 931, 6205…"
            className="h-7 w-full border border-line2 bg-bg px-2 font-mono text-[11px] text-hi outline-none placeholder:text-dim focus:border-mute"
          />
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto pb-3">
          {groups.map((g) => (
            <div key={g.id}>
              <div className="px-3 pb-1 pt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-dim">{g.name}</div>
              {g.items.map((p: any) => (
                <button
                  key={p.id}
                  onClick={() => setId(p.id)}
                  className={clsx(
                    "block w-full border-l-2 px-3 py-1.5 text-left transition-colors",
                    p.id === id ? "border-acc bg-raise" : "border-transparent hover:bg-raise/60"
                  )}
                >
                  <div className={clsx("font-mono text-[11px]", p.id === id ? "text-hi" : "text-ink")}>{p.std}</div>
                  <div className="truncate text-[11px] text-mute">{p.title}</div>
                </button>
              ))}
            </div>
          ))}
          {groups.length === 0 && <div className="px-3 pt-4 text-mute">Ничего не найдено</div>}
        </nav>
        <div className="flex items-center justify-between border-t border-line px-3 py-2">
          <span className="font-mono text-[10px] text-dim">{Object.keys(cat.parts).length} поз.</span>
          <button className={btn} onClick={() => fileRef.current?.click()}>
            + json
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
        </div>
      </aside>

      {/* viewport */}
      <main className="min-h-0 min-w-0">
        <Viewport
          viewerRef={viewerRef}
          wire={wire}
          rotate={rotate}
          explode={explode}
          hasExplode={hasExplode}
          onWire={setWire}
          onRotate={setRotate}
          onExplode={setExplode}
          designation={result?.designation ?? ""}
          std={def?.std ?? ""}
          busy={busy}
          error={error}
          stats={result ? `${result.triangles.toLocaleString("ru-RU")} △  ·  ${fmtMass(result.mass)}` : ""}
        />
      </main>

      {/* inspector */}
      <aside className="flex min-h-0 flex-col border-l border-line bg-panel">
        {def && (
          <div className="border-b border-line px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-dim">{GROUPS[def.group] ?? "Пользовательские"}</div>
            <div className="mt-1 text-[13px] leading-snug text-hi">{def.title}</div>
            <div className="mt-0.5 text-[11px] text-mute">{def.subtitle}</div>
            <div className="mt-2 flex flex-wrap gap-1">
              <span className="border border-acc/70 px-1.5 font-mono text-[10px] text-acc">{def.std}</span>
              {(def.eq ?? []).map((e: string) => (
                <span key={e} className="border border-line2 px-1.5 font-mono text-[10px] text-mute">
                  {e}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="flex border-b border-line">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={clsx(
                "h-8 flex-1 border-b-2 font-mono text-[10px] uppercase tracking-wider transition-colors",
                tab === t.id ? "border-hi text-hi" : "border-transparent text-dim hover:text-mute"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className={clsx("min-h-0 flex-1 px-4 py-4", tab === "json" ? "overflow-hidden" : "overflow-y-auto")}>
          {!result && !error && <div className="text-mute">Расчёт…</div>}
          {result && tab === "params" && (
            <>
              <div className="mb-4 border border-line2 bg-bg px-3 py-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-dim">Условное обозначение</div>
                <div className="mt-1 break-words font-mono text-[12px] text-hi">{result.designation}</div>
              </div>
              {result.paramDescs.map((p) => (
                <ParamField key={p.id} p={p} onChange={setParam} />
              ))}
              {result.warnings.length > 0 && (
                <div className="mt-2 border-l-2 border-warn pl-2.5">
                  {result.warnings.map((w, i) => (
                    <div key={i} className="mb-1 text-[11px] text-warn">
                      {w}
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-5 grid grid-cols-2 gap-px bg-line font-mono">
                <div className="bg-panel py-2 pr-2">
                  <div className="text-[10px] uppercase tracking-wider text-dim">Масса</div>
                  <div className="text-[13px] text-hi">{fmtMass(result.mass)}</div>
                </div>
                <div className="bg-panel py-2 pl-3">
                  <div className="text-[10px] uppercase tracking-wider text-dim">Объём</div>
                  <div className="text-[13px] text-hi">{(result.volume / 1000).toFixed(2)} см³</div>
                </div>
              </div>
            </>
          )}
          {result && tab === "dims" && <DimsTable r={result} />}
          {result && tab === "bom" && <BomTable r={result} />}
          {tab === "json" && def && (
            <JsonEditor text={defText} onApply={applyJson} onReset={() => { setOverrides((o) => { const n = { ...o }; delete n[id]; return n; }); setJsonError(null); }} error={jsonError} modified={!!overrides[id]} />
          )}
        </div>
        <div className="border-t border-line px-4 py-2 font-mono text-[10px] leading-relaxed text-dim">
          Единицы — мм · плотность по материалу · экспорт в CAD-ориентации (Z вверх)
        </div>
      </aside>
    </div>
  );
}
