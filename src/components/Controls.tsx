import { useEffect, useState } from "react";
import clsx from "clsx";
import type { BuildResult, ParamDesc } from "../engine/build";
import { fmtNum } from "../engine/expr";

const label = "mb-1 block font-mono text-[10px] uppercase tracking-wider text-mute";
const field =
  "h-7 w-full border border-line2 bg-bg px-2 font-mono text-[12px] text-hi outline-none focus:border-mute";

export function ParamField({ p, onChange }: { p: ParamDesc; onChange: (id: string, v: any) => void }) {
  const [text, setText] = useState(String(p.value));
  useEffect(() => setText(String(p.value)), [p.value]);

  if (p.type === "number") {
    const lo = p.stdMin ?? -Infinity,
      hi = p.stdMax ?? Infinity;
    const series = (p.series ?? []).filter((v) => v >= lo && v <= hi);
    return (
      <div className="mb-3.5">
        <label className={label}>
          {p.label}
          {p.unit ? <span className="text-dim"> · {p.unit}</span> : null}
        </label>
        <div className="flex gap-1.5">
          <input
            type="number"
            className={field}
            value={text}
            min={p.min}
            max={p.max}
            step={p.step ?? 1}
            onChange={(e) => {
              setText(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value !== "" && Number.isFinite(n)) onChange(p.id, n);
            }}
          />
          {series.length > 0 && (
            <select
              className={clsx(field, "w-24 cursor-pointer")}
              value={series.includes(Number(p.value)) ? String(p.value) : ""}
              onChange={(e) => e.target.value && onChange(p.id, Number(e.target.value))}
            >
              <option value="">ряд</option>
              {series.map((s) => (
                <option key={s} value={s}>
                  {fmtNum(s)}
                </option>
              ))}
            </select>
          )}
        </div>
        {p.stdMin !== undefined && p.stdMax !== undefined && (
          <div className="mt-1 font-mono text-[10px] text-dim">
            ст. диапазон {fmtNum(p.stdMin)} … {fmtNum(p.stdMax)}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="mb-3.5">
      <label className={label}>{p.label}</label>
      <select className={clsx(field, "cursor-pointer")} value={String(p.value)} onChange={(e) => onChange(p.id, e.target.value)}>
        {p.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function fmtMass(g: number): string {
  if (g >= 1000) return `${(g / 1000).toFixed(3)} кг`;
  if (g >= 10) return `${g.toFixed(1)} г`;
  return `${g.toFixed(2)} г`;
}

export function DimsTable({ r }: { r: BuildResult }) {
  return (
    <table className="w-full border-collapse font-mono text-[11px]">
      <tbody>
        {r.dims.map((d, i) => (
          <tr key={d.id + i} className="border-b border-line">
            <td className="py-1.5 pr-2 text-mute">{d.label}</td>
            <td className="py-1.5 text-right text-hi">{d.value}</td>
            <td className="w-8 py-1.5 pl-2 text-dim">{d.unit}</td>
          </tr>
        ))}
        <tr className="border-b border-line">
          <td className="py-1.5 pr-2 text-mute">Объём</td>
          <td className="py-1.5 text-right text-hi">{fmtNum(r.volume / 1000, 3)}</td>
          <td className="py-1.5 pl-2 text-dim">см³</td>
        </tr>
        <tr>
          <td className="py-1.5 pr-2 text-mute">Масса (расч.)</td>
          <td className="py-1.5 text-right text-hi">{fmtMass(r.mass).split(" ")[0]}</td>
          <td className="py-1.5 pl-2 text-dim">{fmtMass(r.mass).split(" ")[1]}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function BomTable({ r }: { r: BuildResult }) {
  return (
    <table className="w-full border-collapse font-mono text-[11px]">
      <thead>
        <tr className="border-b border-line2 text-left text-[10px] uppercase tracking-wider text-dim">
          <th className="pb-1.5 pr-1 font-normal">№</th>
          <th className="pb-1.5 font-normal">Деталь</th>
          <th className="pb-1.5 text-right font-normal">Шт</th>
          <th className="pb-1.5 text-right font-normal">Масса</th>
        </tr>
      </thead>
      <tbody>
        {r.bom.map((b, i) => (
          <tr key={i} className="border-b border-line align-top">
            <td className="py-1.5 pr-1 text-dim">{i + 1}</td>
            <td className="py-1.5 pr-2">
              <div className="text-hi">{b.name}</div>
              <div className="text-[10px] text-mute">{b.material}</div>
            </td>
            <td className="py-1.5 text-right text-ink">{b.qty}</td>
            <td className="py-1.5 text-right text-ink">{fmtMass(b.mass * b.qty)}</td>
          </tr>
        ))}
        <tr>
          <td />
          <td className="pt-2 text-mute">Итого</td>
          <td />
          <td className="pt-2 text-right text-hi">{fmtMass(r.mass)}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function JsonEditor({
  text,
  onApply,
  onReset,
  error,
  modified,
}: {
  text: string;
  onApply: (t: string) => void;
  onReset: () => void;
  error: string | null;
  modified: boolean;
}) {
  const [v, setV] = useState(text);
  useEffect(() => setV(text), [text]);
  return (
    <div className="flex h-full flex-col">
      <textarea
        spellCheck={false}
        value={v}
        onChange={(e) => setV(e.target.value)}
        className="min-h-0 flex-1 resize-none border border-line2 bg-bg p-2 font-mono text-[10.5px] leading-[1.5] text-ink outline-none focus:border-mute"
      />
      {error && <div className="mt-2 font-mono text-[10.5px] text-red-400">{error}</div>}
      <div className="mt-2 flex gap-1.5">
        <button
          onClick={() => onApply(v)}
          className="h-7 flex-1 border border-hi bg-hi font-mono text-[10px] uppercase tracking-wider text-bg hover:bg-white"
        >
          Применить
        </button>
        <button
          onClick={onReset}
          disabled={!modified}
          className="h-7 border border-line2 px-3 font-mono text-[10px] uppercase tracking-wider text-mute enabled:hover:border-mute enabled:hover:text-hi disabled:opacity-40"
        >
          Сброс
        </button>
      </div>
    </div>
  );
}
