/** Скачать данные как файл. */
export function download(data: BlobPart, filename: string, type = "application/octet-stream"): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Кириллица в именах файлов ломается в части CAD-систем, архиваторов и браузеров без UTF-8,
// поэтому имена экспортируемых файлов переводятся в латиницу.
const CYRILLIC: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "j", к: "k", л: "l", м: "m", н: "n", о: "o",
  п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  і: "i", ї: "ji", є: "je", ґ: "g", ў: "u",
};

/**
 * Безопасное имя файла из обозначения детали: кириллица переводится в латиницу,
 * пробелы и знаки заменяются подчёркиванием, «×» — на «x».
 */
export function safeName(s: string): string {
  const latin = s
    .toLowerCase()
    .replace(/[а-яёіїєґў]/g, (ch) => CYRILLIC[ch] ?? "")
    .replace(/[×]/g, "x");
  return latin
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);
}
