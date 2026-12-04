import { useId, useState } from "react";
import clsx from "clsx";
import type { ParamDesc } from "@/engine";
import { fmtNumber } from "../../format";
import { field, label } from "../styles";

export interface ParamFieldProps {
  p: ParamDesc;
  onChange: (id: string, value: any) => void;
}

/** Поле параметра детали: число с рядом предпочтительных значений либо выбор из списка. */
export function ParamField({ p, onChange }: ParamFieldProps) {
  const id = useId();
  const [text, setText] = useState(String(p.value));
  // Значение из построенной модели заменяет набранный текст (например, после ограничения диапазоном).
  const [shown, setShown] = useState(p.value);
  if (shown !== p.value) {
    setShown(p.value);
    setText(String(p.value));
  }

  if (p.type === "number") {
    const lo = p.stdMin ?? -Infinity;
    const hi = p.stdMax ?? Infinity;
    const series = (p.series ?? []).filter((v) => v >= lo && v <= hi);
    return (
      <div className="mb-3.5">
        <label className={label} htmlFor={id}>
          {p.label}
          {p.unit ? <span className="text-ink-faint"> · {p.unit}</span> : null}
        </label>
        <div className="flex gap-1.5">
          <input
            id={id}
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
              aria-label={`${p.label}: предпочтительный ряд`}
              className={clsx(field, "w-24 cursor-pointer")}
              value={series.includes(Number(p.value)) ? String(p.value) : ""}
              onChange={(e) => e.target.value && onChange(p.id, Number(e.target.value))}
            >
              <option value="">ряд</option>
              {series.map((s) => (
                <option key={s} value={s}>
                  {fmtNumber(s)}
                </option>
              ))}
            </select>
          )}
        </div>
        {p.stdMin !== undefined && p.stdMax !== undefined && (
          <div className="mt-1 font-mono text-label text-ink-faint">
            ст. диапазон {fmtNumber(p.stdMin)} … {fmtNumber(p.stdMax)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mb-3.5">
      <label className={label} htmlFor={id}>
        {p.label}
      </label>
      <select id={id} className={clsx(field, "cursor-pointer")} value={String(p.value)} onChange={(e) => onChange(p.id, e.target.value)}>
        {p.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
