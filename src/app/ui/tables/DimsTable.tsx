import clsx from "clsx";
import type { BuildReport } from "../../build/protocol";
import { fmtMass, fmtVolumeCm3 } from "../../format";
import { cell, table } from "../styles";

/** Таблица размеров детали с объёмом и расчётной массой. */
export function DimsTable({ r }: { r: BuildReport }) {
  const mass = fmtMass(r.mass);
  return (
    <table className={table}>
      <tbody>
        {r.dims.map((d, i) => (
          <tr key={d.id + i}>
            <td className={clsx(cell, "pr-2 text-mute")}>{d.label}</td>
            <td className={clsx(cell, "text-right text-hi")}>{d.value}</td>
            <td className={clsx(cell, "w-8 pl-2 text-dim")}>{d.unit}</td>
          </tr>
        ))}
        <tr>
          <td className={clsx(cell, "pr-2 text-mute")}>Объём</td>
          <td className={clsx(cell, "text-right text-hi")}>{fmtVolumeCm3(r.volume)}</td>
          <td className={clsx(cell, "pl-2 text-dim")}>см³</td>
        </tr>
        <tr>
          <td className="py-1.5 pr-2 text-mute">Масса (расч.)</td>
          <td className="py-1.5 text-right text-hi">{mass.value}</td>
          <td className="w-8 py-1.5 pl-2 text-dim">{mass.unit}</td>
        </tr>
      </tbody>
    </table>
  );
}
