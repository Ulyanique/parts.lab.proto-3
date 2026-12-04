import clsx from "clsx";
import type { BuildReport } from "../../build/protocol";
import { fmtMassText } from "../../format";
import { cell, table } from "../styles";

/** Спецификация сборки: позиции, количество, масса. */
export function BomTable({ r }: { r: BuildReport }) {
  return (
    <table className={table}>
      <thead>
        <tr className="border-b border-line-strong text-left text-label uppercase tracking-label text-ink-faint">
          <th className="pb-1.5 pr-1 font-normal">№</th>
          <th className="pb-1.5 font-normal">Деталь</th>
          <th className="pb-1.5 text-right font-normal">Шт</th>
          <th className="pb-1.5 text-right font-normal">Масса</th>
        </tr>
      </thead>
      <tbody>
        {r.bom.map((b, i) => (
          <tr key={i} className="align-top">
            <td className={clsx(cell, "pr-1 text-ink-faint")}>{i + 1}</td>
            <td className={clsx(cell, "pr-2")}>
              <div className="text-ink-strong">{b.name}</div>
              <div className="text-label text-ink-muted">{b.material}</div>
            </td>
            <td className={clsx(cell, "text-right text-ink")}>{b.qty}</td>
            <td className={clsx(cell, "text-right text-ink")}>{fmtMassText(b.mass * b.qty)}</td>
          </tr>
        ))}
        <tr>
          <td />
          <td className="pt-2 text-ink-muted">Итого</td>
          <td />
          <td className="pt-2 text-right text-ink-strong">{fmtMassText(r.mass)}</td>
        </tr>
      </tbody>
    </table>
  );
}
