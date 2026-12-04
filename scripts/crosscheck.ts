/**
 * Сверка каталога с соседними репозиториями экосистемы parts.lab (см. ecosystem.json).
 * Для каждого соседа берётся ветка с самым свежим коммитом (или заданная `--ref`),
 * общие детали сравниваются по стандартам и значениям таблиц.
 *
 *   npm run crosscheck                          # все соседи, свежайшие ветки
 *   npm run crosscheck -- --ref proto-2=main    # конкретная ветка
 *   npm run crosscheck -- --local proto-4=../p4 # локальная копия вместо клонирования
 *   npm run crosscheck -- --out /tmp/report.md  # отчёт в файл
 *
 * Расхождение — не ошибка сборки, а задача: значение сверяется с изданием стандарта,
 * неверная сторона исправляется (STANDARD.md, «Сверка с соседями»).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadCatalog } from "./crosscheck/catalog";
import { compareCatalogs, formatReport } from "./crosscheck/compare";
import { checkPassports, type PassportReport } from "./crosscheck/passport";

interface Repo {
  id: string;
  url: string;
  catalog: string;
}

const root = join(import.meta.dirname, "..");
const eco = JSON.parse(readFileSync(join(root, "ecosystem.json"), "utf8")) as { self: string; repos: Repo[] };

const argPairs = (flag: string): Record<string, string> => {
  const out: Record<string, string> = {};
  process.argv.forEach((a, i) => {
    if (a === flag && process.argv[i + 1]) {
      const [k, ...v] = process.argv[i + 1].split("=");
      out[k] = v.join("=");
    }
  });
  return out;
};
const refs = argPairs("--ref");
const locals = argPairs("--local");
const outIndex = process.argv.indexOf("--out");
const outFile = outIndex > 0 ? process.argv[outIndex + 1] : undefined;

const git = (args: string[], cwd?: string) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** Клонирует репозиторий без содержимого файлов и выбирает самую свежую (или заданную) ветку. */
function checkout(repo: Repo, dir: string): string {
  git(["clone", "--quiet", "--filter=blob:none", "--no-checkout", repo.url, dir]);
  const branches = git(["for-each-ref", "--sort=-committerdate", "--format=%(refname:lstrip=3)", "refs/remotes/origin"], dir)
    .split("\n")
    .filter((b) => b && b !== "HEAD");
  const branch = refs[repo.id] ?? branches[0];
  git(["checkout", "--quiet", `origin/${branch}`], dir);
  return `${branch} @ ${git(["rev-parse", "--short", "HEAD"], dir)}`;
}

const self = eco.repos.find((r) => r.id === eco.self)!;
const ours = loadCatalog(join(root, self.catalog));
const passportLine = (r: PassportReport) =>
  `Паспорт по общей схеме (schemas/part-passport.schema.json): ${r.valid} из ${r.total}` +
  (r.samples.length ? `\n\n${r.samples.map((s) => `- ${s}`).join("\n")}` : "") +
  "\n";
const sections: string[] = [
  `## Сверка каталога ${eco.self} с соседями (${new Date().toISOString().slice(0, 10)})`,
  "",
  `### ${eco.self} (этот репозиторий)`,
  "",
  passportLine(checkPassports(ours)),
];

for (const repo of eco.repos.filter((r) => r.id !== eco.self)) {
  let dir = locals[repo.id];
  let label = dir ? `локальная копия ${dir}` : "";
  const temp = dir ? undefined : mkdtempSync(join(tmpdir(), `${repo.id}-`));
  try {
    if (temp) {
      dir = temp;
      label = checkout(repo, temp);
    }
    const theirs = loadCatalog(join(dir!, repo.catalog));
    sections.push(formatReport(`${repo.id} (${label}), деталей: ${Object.keys(theirs).length}`, compareCatalogs(ours, theirs)));
    sections.push(passportLine(checkPassports(theirs)));
  } catch (e) {
    sections.push(`### ${repo.id}\n\nНе удалось получить каталог: ${(e as Error).message.split("\n")[0]}\n`);
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

const report = sections.join("\n");
if (outFile) writeFileSync(outFile, report);
console.log(report);
