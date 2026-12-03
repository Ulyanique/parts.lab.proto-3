import type { BuildReport } from "../../build/protocol";
import { fmtMass, fmtVolumeCm3 } from "../../format";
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
      <div className="mb-4 border border-line2 bg-bg px-3 py-2">
        <div className="font-mono text-[10px] uppercase tracking-wider text-dim">Условное обозначение</div>
        <div className="mt-1 break-words font-mono text-[12px] text-hi">{r.designation}</div>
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
            <div key={i} className="mb-1 text-[11px] text-warn">
              {w}
            </div>
          ))}
        </div>
      )}
      <div className="mt-5 grid grid-cols-2 gap-px bg-line font-mono">
        <div className="bg-panel py-2 pr-2">
          <div className="text-[10px] uppercase tracking-wider text-dim">Масса</div>
          <div className="text-[13px] text-hi">{fmtMass(r.mass).value + " " + fmtMass(r.mass).unit}</div>
        </div>
        <div className="bg-panel py-2 pl-3">
          <div className="text-[10px] uppercase tracking-wider text-dim">Объём</div>
          <div className="text-[13px] text-hi">{fmtVolumeCm3(r.volume)} см³</div>
        </div>
      </div>
    </>
  );
}
