import type { BomRow } from "../types";

/** Объединение одинаковых позиций спецификации: имя, материал и масса совпадают. */
export function aggregate(rows: BomRow[]): BomRow[] {
  const out: BomRow[] = [];
  for (const r of rows) {
    const found = out.find((x) => x.name === r.name && x.material === r.material && Math.abs(x.mass - r.mass) < 1e-9);
    if (found) found.qty += r.qty;
    else out.push({ ...r });
  }
  return out;
}
