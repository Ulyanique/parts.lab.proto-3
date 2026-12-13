import type { BuildReport } from "../../build/protocol";
import { NBSP, fmtMassText, fmtVolumeCm3 } from "../../format";
import { ParamField } from "../fields/ParamField";
import { button } from "../styles";

export interface ParamsTabProps {
  r: BuildReport;
  onParam: (id: string, value: any) => void;
  onReset: () => void;
  canReset: boolean;
}

/** Вкладка «Параметры»: обозначение, поля ввода, предупреждения, масса и объём. */
export function ParamsTab({ r, onParam, onReset, canReset }: ParamsTabProps) {
  return (
    <>
      <div className="mb-4 border border-line-strong bg-bg px-3 py-2">
        <div className="font-mono text-label uppercase tracking-label text-ink-faint">Условное обозначение</div>
        <div className="mt-1 break-words font-mono text-body text-ink-strong">{r.designation}</div>
      </div>
      {r.paramDescs.map((p) => (
        <ParamField key={p.id} p={p} onChange={onParam} />
      ))}
      {canReset && (
        <button className={button} onClick={onReset}>
          сбросить параметры
        </button>
      )}
      {r.warnings.length > 0 && (
        <div className="mt-2 border-l-2 border-warn pl-2.5">
          {r.warnings.map((w, i) => (
            <div key={i} className="mb-1 text-small text-warn">
              {w}
            </div>
          ))}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-px bg-line font-mono">
        <div className="bg-panel py-2 pr-2">
          <div className="text-label uppercase tracking-label text-ink-faint">Масса</div>
          <div className="text-value text-ink-strong">{fmtMassText(r.mass)}</div>
        </div>
        <div className="bg-panel py-2 pl-3">
          <div className="text-label uppercase tracking-label text-ink-faint">Объём</div>
          <div className="text-value text-ink-strong">{fmtVolumeCm3(r.volume) + NBSP}см³</div>
        </div>
      </div>
    </>
  );
}
