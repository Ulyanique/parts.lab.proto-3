import clsx from "clsx";
import type { BuildReport } from "../../build/protocol";
import { fmtMassText } from "../../format";
import { cell, table } from "../styles";

/** Спецификация сборки: позиции, количество, масса. */
export function BomTable({ r }: { r: BuildReport }) {
  return (
    <table className={table}>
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
          <tr key={i} className="align-top">
            <td className={clsx(cell, "pr-1 text-dim")}>{i + 1}</td>
            <td className={clsx(cell, "pr-2")}>
              <div className="text-hi">{b.name}</div>
              <div className="text-[10px] text-mute">{b.material}</div>
            </td>
            <td className={clsx(cell, "text-right text-ink")}>{b.qty}</td>
            <td className={clsx(cell, "text-right text-ink")}>{fmtMassText(b.mass * b.qty)}</td>
          </tr>
        ))}
        <tr>
          <td />
          <td className="pt-2 text-mute">Итого</td>
          <td />
          <td className="pt-2 text-right text-hi">{fmtMassText(r.mass)}</td>
        </tr>
      </tbody>
    </table>
  );
}
