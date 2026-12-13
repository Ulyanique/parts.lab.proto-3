/** Сравнение нейтральных каталогов двух репозиториев parts.lab. */
import type { NeutralCatalog } from "./catalog";

export interface ValueDiff {
  row: string;
  col: string;
  ours: number;
  theirs: number;
}

export interface PartDiff {
  id: string;
  values: ValueDiff[];
  /** Типоразмеры, которые есть только у соседа (кандидаты на расширение каталога). */
  theirRowsOnly: string[];
  /** Коды стандартов соседа, которых нет у нас. */
  theirStandardsOnly: string[];
}

export interface CatalogDiff {
  /** Детали, которых нет у нас (кандидаты на перенос). */
  theirPartsOnly: string[];
  parts: PartDiff[];
}

/** Числовые расхождения по совпадающим деталям, типоразмерам и столбцам. */
export function compareCatalogs(ours: NeutralCatalog, theirs: NeutralCatalog, tolerance = 1e-9): CatalogDiff {
  const parts: PartDiff[] = [];
  for (const id of Object.keys(ours).sort()) {
    const a = ours[id];
    const b = theirs[id];
    if (!b) continue;
    const values: ValueDiff[] = [];
    for (const row of Object.keys(a.rows)) {
      const ra = a.rows[row];
      const rb = b.rows[row];
      if (!rb) continue;
      for (const col of Object.keys(ra)) {
        const x = ra[col];
        const y = rb[col];
        if (typeof x === "number" && typeof y === "number" && Math.abs(x - y) > tolerance) values.push({ row, col, ours: x, theirs: y });
      }
    }
    const theirRowsOnly = Object.keys(b.rows).filter((r) => !(r in a.rows));
    const theirStandardsOnly = b.standards.filter((c) => !a.standards.includes(c));
    if (values.length || theirRowsOnly.length || theirStandardsOnly.length) parts.push({ id, values, theirRowsOnly, theirStandardsOnly });
  }
  const theirPartsOnly = Object.keys(theirs).filter((id) => !ours[id]).sort();
  return { theirPartsOnly, parts };
}

/** Отчёт в Markdown для описания PR и для заметок агентам. */
export function formatReport(title: string, diff: CatalogDiff): string {
  const lines = [`### ${title}`, ""];
  if (diff.theirPartsOnly.length) lines.push(`Детали, которых нет у нас: ${diff.theirPartsOnly.map((id) => `\`${id}\``).join(", ")}`, "");
  if (!diff.parts.length) lines.push("Расхождений по общим деталям нет.", "");
  for (const p of diff.parts) {
    lines.push(`**${p.id}**`);
    if (p.theirStandardsOnly.length) lines.push(`- стандарты только у соседа: ${p.theirStandardsOnly.join(", ")}`);
    if (p.theirRowsOnly.length) lines.push(`- типоразмеры только у соседа: ${p.theirRowsOnly.join(", ")}`);
    for (const v of p.values) lines.push(`- ${v.row}.${v.col}: у нас ${v.ours}, у соседа ${v.theirs}`);
    lines.push("");
  }
  return lines.join("\n");
}
