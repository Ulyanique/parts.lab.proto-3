// Трёхсторонний план синхронизации канона LABS: квитанция (база) × снимок Drive × локальные файлы.
// Только чтение: печатает labs.sync-plan/1, код 2 — нужен разбор, 0 — всё совпадает.
//   1. Получить список файлов папки arena.ai/LABS (md5Checksum, mimeType, parents) и сохранить как
//      .labs/drive-snapshot.json (labs.drive-snapshot/1, complete: true).
//   2. npm run labs:plan
//   3. download-review — локально без изменений: скачать и заменить; upload-review — перечитать md5 и загрузить;
//      conflict — трёхстороннее слияние; после записи обновить .labs/receipt.json (npm run labs:plan -- --receipt-update).
// Отчёты обмена и подпапка standards/ не зеркалируются в standards/shared/: их Drive ID с причиной перечислены
// в .labs/remote-ignore.json, такие строки получают статус ignored-remote и не требуют разбора. Новый файл Drive,
// которого нет ни в квитанции, ни в списке, по-прежнему untracked-remote — его надо разобрать.
import { existsSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { inventory, readJson } from "./files.mjs";
import { planSync } from "./sync-plan.mjs";

const { values } = parseArgs({
  options: {
    remote: { type: "string", default: ".labs/drive-snapshot.json" },
    receipt: { type: "string", default: ".labs/receipt.json" },
    ignore: { type: "string", default: ".labs/remote-ignore.json" },
    "receipt-update": { type: "boolean", default: false },
    summary: { type: "boolean", default: false },
  },
});
try {
  const receipt = readJson(values.receipt);
  const snapshot = readJson(values.remote);
  const local = inventory(process.cwd());
  if (values["receipt-update"]) {
    // Новая база: файлы, где локальная копия совпадает со снимком Drive (md5), плюс новые совпавшие по имени.
    const remote = new Map(snapshot.files.map((f) => [f.name, f]));
    const files = [];
    for (const l of local) {
      const r = remote.get(l.path.split("/").at(-1));
      if (r && r.md5Checksum === l.md5) files.push({ path: l.path, driveId: r.id, driveMd5: r.md5Checksum, sha256: l.sha256 });
      else {
        const old = receipt.files.find((f) => f.path === l.path);
        if (old) files.push(old);
      }
    }
    const next = { ...receipt, date: new Date().toISOString().slice(0, 10), observedAt: snapshot.observedAt, files };
    writeFileSync(values.receipt, JSON.stringify(next, null, 2) + "\n");
    console.log(`квитанция: ${files.length} файлов`);
  } else {
    const report = planSync({ receipt, snapshot, local });
    // Список намеренно не зеркалируемых файлов (labs.remote-ignore/1); сам планировщик proto-4 не меняется.
    const ignore = existsSync(values.ignore) ? readJson(values.ignore) : { files: [] };
    if (ignore.files.length && ignore.schema !== "labs.remote-ignore/1") throw new Error("Unsupported ignore schema");
    const ignored = new Map(ignore.files.map((f) => [f.driveId, f]));
    for (const e of report.entries) {
      const hit = e.status === "untracked-remote" && ignored.get(e.driveId);
      if (!hit) continue;
      if (hit.name !== e.name) throw new Error(`ignore: у ${e.driveId} имя ${e.name}, в списке ${hit.name}`);
      e.status = "ignored-remote";
      e.reason = hit.reason;
    }
    report.reviewRequired = report.entries.some((e) => e.status !== "unchanged" && e.status !== "ignored-remote");
    if (values.summary) {
      for (const e of report.entries) if (e.status !== "unchanged" && e.status !== "ignored-remote") console.log(`${e.status.padEnd(17)} ${e.path ?? e.name}`);
      const skipped = report.entries.filter((e) => e.status === "ignored-remote").length;
      console.log(`${report.reviewRequired ? "нужен разбор" : "всё совпадает"} (не зеркалируются: ${skipped})`);
    } else console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.reviewRequired ? 2 : 0;
  }
} catch (error) {
  console.error(`[labs:plan] ${error.message}`);
  process.exitCode = 1;
}
