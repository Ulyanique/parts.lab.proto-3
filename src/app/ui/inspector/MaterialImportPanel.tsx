import { useId, useRef, useState, type ChangeEvent } from "react";
import { useBuild } from "../../build/BuildProvider";
import { inspectMaterialFile, inspectMaterialText, type MaterialImport } from "../../interop/materialImport";
import { useAppState, useDispatch } from "../../store/StoreProvider";
import { button } from "../styles";

const note = "my-2 text-small leading-relaxed text-ink-muted";
const caption = "mt-3 block font-mono text-label uppercase tracking-label text-ink-muted";
const text =
  "w-full break-all rounded-control border border-control bg-bg px-2 py-1 font-mono text-small text-ink-strong outline-none focus:border-accent pointer-coarse:text-touch-input";

type Checked = Extract<MaterialImport, { ok: true }>;

/**
 * «LABS · Импорт материала» — материал из mat.lab (`appearance/1`, ZIP-пакет карт или material.json) или
 * из proto-4 (`lab.material/1`). Порядок как у переноса болта: файл или текст → проверка → отчёт (что
 * взято, что вычислено из карт, что не переносится) → согласие → «Добавить». Материал попадает во все
 * параметры-материалы и сохраняется в рабочем месте; сам файл и карты не хранятся.
 */
export function MaterialImportPanel() {
  const { partId, materials } = useAppState();
  const { model } = useBuild();
  const dispatch = useDispatch();
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<MaterialImport | null>(null);
  const [source, setSource] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [assign, setAssign] = useState(true);
  const [message, setMessage] = useState("");

  // Параметр-материал текущей детали: первый в списке (покрытие, материал корпуса…).
  const materialParam = model?.report.paramDescs.find((p) => p.type === "material");
  const checked: Checked | null = result?.ok ? result : null;
  const entries = Object.entries(materials);

  const show = (r: MaterialImport, from: string) => {
    setResult(r);
    setSource(from);
    setAccepted(false);
    setMessage("");
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 100_000_000) return show({ ok: false, error: "файл больше 100 МБ" }, f.name);
    show(inspectMaterialFile(new Uint8Array(await f.arrayBuffer())), f.name);
  };
  const add = () => {
    if (!checked) return;
    dispatch({ type: "addMaterial", key: checked.key, def: checked.def });
    if (assign && materialParam) dispatch({ type: "setParam", partId, paramId: materialParam.id, value: checked.key });
    setResult(null);
    setAccepted(false);
    setInput("");
    setMessage(
      `Материал «${checked.def.name}» добавлен` +
        (assign && materialParam ? ` и назначен параметру «${materialParam.label}»; масса пересчитана по ρ = ${checked.def.density} кг/м³.` : ".")
    );
  };

  return (
    <details className="mt-5 border-t border-line pt-3" data-testid="material-import">
      <summary className="cursor-pointer font-mono text-label uppercase tracking-label text-ink-muted pointer-coarse:py-3">
        LABS · Импорт материала
      </summary>
      <p className={note}>
        Пакет карт mat.lab (<span className="font-mono">appearance/1</span>, ZIP или material.json) или материал proto-4 (
        <span className="font-mono">lab.material/1</span>). Нужна плотность: без неё массу не посчитать. Карты на деталь пока не
        накладываются — если цвет или шероховатость заданы картой, берётся её среднее значение. Граф mat.lab не исполняется.
      </p>

      {entries.length > 0 && (
        <ul className="my-2 divide-y divide-line border-y border-line" data-testid="material-list">
          {entries.map(([key, def]) => (
            <li key={key} className="flex items-center gap-2 py-1.5 text-small">
              <span aria-hidden data-content-color className="size-3 shrink-0 rounded-full border border-line-strong" style={{ background: def.color }} />
              <span className="min-w-0 flex-1 truncate text-ink">
                {def.name} <span className="font-mono text-ink-faint">· {def.density} кг/м³</span>
              </span>
              <button
                type="button"
                className={button}
                aria-label={`Удалить материал ${def.name ?? key}`}
                onClick={() => {
                  dispatch({ type: "removeMaterial", key });
                  setMessage(`Материал «${def.name ?? key}» удалён; детали с ним вернулись к материалу по умолчанию.`);
                }}
              >
                Удалить
              </button>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={file}
        id={`${id}-file`}
        type="file"
        accept=".zip,.json,application/zip,application/json"
        className="sr-only"
        aria-label="Файл материала (.zip, .json)"
        tabIndex={-1}
        onChange={(e) => void onFile(e)}
      />
      <button type="button" className={`${button} mt-2 w-full`} onClick={() => file.current?.click()}>
        Выбрать файл (.zip, .json)
      </button>
      <label className={caption} htmlFor={`${id}-text`}>
        Или вставьте JSON
      </label>
      <textarea
        id={`${id}-text`}
        rows={3}
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          setResult(null);
          setAccepted(false);
        }}
        className={text}
      />
      <button type="button" className={`${button} mt-2 w-full`} disabled={!input.trim()} onClick={() => show(inspectMaterialText(input), "текст")}>
        Проверить текст
      </button>

      {result && !result.ok && (
        <p className="my-2 border-l-2 border-warn pl-2.5 text-small text-warn" data-testid="material-error">
          {source}: {result.format ? `${result.format} — ` : ""}
          {result.error}
        </p>
      )}
      {checked && (
        <div className="my-2 border border-line-strong bg-bg px-3 py-2 text-small text-ink" data-testid="material-report">
          <p className="flex items-center gap-2">
            <span aria-hidden data-content-color className="size-4 shrink-0 rounded-full border border-line-strong" style={{ background: checked.def.color }} />
            <span>
              <b className="font-medium text-ink-strong">{checked.def.name}</b> · {checked.format}
            </span>
          </p>
          <p className="mt-1 font-mono text-label leading-relaxed text-ink-muted">
            {checked.key} · ρ {checked.def.density} кг/м³ · цвет {checked.def.color} · металличность {checked.def.metalness ?? "—"} ·
            шероховатость {checked.def.roughness ?? "—"}
          </p>
          {checked.derived.length > 0 && <List title="Вычислено" items={checked.derived} />}
          {checked.ignored.length > 0 && <List title="Не переносится" items={checked.ignored} muted />}
          {checked.warnings.length > 0 && <List title="Замечания" items={checked.warnings} warn />}
          {materials[checked.key] && <p className="mt-1 text-warn">Заменит ранее импортированный материал с тем же ключом.</p>}
          <label className="mt-2 flex items-center gap-2 pointer-coarse:min-h-touch">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            Добавить материал в рабочее место
          </label>
          {materialParam && (
            <label className="mt-1 flex items-center gap-2 pointer-coarse:min-h-touch">
              <input type="checkbox" checked={assign} onChange={(e) => setAssign(e.target.checked)} />
              Сразу назначить параметру «{materialParam.label}»
            </label>
          )}
        </div>
      )}
      <button type="button" className={`${button} mt-2 w-full`} disabled={!checked || !accepted} onClick={add}>
        Добавить
      </button>
      <p role="status" className="my-2 text-small text-ink empty:hidden">
        {message}
      </p>
      <p className="mt-2 font-mono text-label leading-relaxed text-ink-faint">
        Правила чтения — как readMapPackage mat.lab.proto-2 (f60a2ef); проверка: tests/conformance/appearanceImport.test.ts.
      </p>
    </details>
  );
}

function List({ title, items, muted, warn }: { title: string; items: string[]; muted?: boolean; warn?: boolean }) {
  return (
    <div className={`mt-1 ${warn ? "text-warn" : muted ? "text-ink-muted" : ""}`}>
      {title}:
      <ul className="list-disc pl-4">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
