import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { strToU8, unzipSync, zipSync, zlibSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { inspectMaterialFile, inspectMaterialText, userMaterialKey, zipDirectory } from "@/app/interop/materialImport";
import { pngMean } from "@/app/interop/png";
import { BASE_CATALOG, composeCatalog } from "@/catalog";
import { buildPart, createManifoldKernel, type BuildDeps, type MaterialDef } from "@/engine";

/**
 * Импорт материалов mat.lab.proto-2 (`appearance/1`, ZIP-пакет карт) и proto-4 (`lab.material/1`).
 *
 * Фикстуры — настоящие пакеты, собранные `createMapPackage` mat.proto-2 @ f60a2ef из их библиотечных графов
 * и принятые их `readMapPackage` (provenance.json). Карты синтетические с известными средними (make-maps.py),
 * ожидаемые значения посчитаны отдельно на Python, а не нашим кодом. Код mat.proto-2 здесь не исполняется.
 * `appearance-v1/means/` — те же пакеты, собранные mat.proto-2 @ 49dfcbd с полем `mapMeans` (LABS-017);
 * их средние совпали с нашими Python-эталонами до знака (means/provenance.json).
 */

const KIT = join(__dirname, "appearance-v1");
const provenance = JSON.parse(readFileSync(join(KIT, "provenance.json"), "utf8"));
const zip = (name: string) => new Uint8Array(readFileSync(join(KIT, name)));
const suite = JSON.parse(readFileSync(join(__dirname, "material-v1", "suite.json"), "utf8"));

/** Переупаковка пакета с правкой содержимого — для отрицательных проверок. */
function repack(name: string, edit: (files: Record<string, Uint8Array>) => void): Uint8Array {
  const files = unzipSync(zip(name));
  edit(files);
  return zipSync(files);
}
const editMaterial = (files: Record<string, Uint8Array>, edit: (m: Record<string, unknown>) => void) => {
  const m = JSON.parse(new TextDecoder().decode(files["material.json"]));
  edit(m);
  files["material.json"] = strToU8(JSON.stringify(m));
};

describe("фикстуры appearance/1: происхождение", () => {
  it("ZIP-пакеты побайтно совпадают с записанными sha256", () => {
    for (const [file, sha] of Object.entries(provenance.outputs as Record<string, string>))
      expect(createHash("sha256").update(readFileSync(join(KIT, file))).digest("hex"), file).toBe(sha);
    expect(provenance.revision).toMatch(/^f60a2ef[0-9a-f]{33}$/);
  });
});

describe("appearance/1 · ZIP mat.proto-2", () => {
  it("оцинковка: цвет и шероховатость — средние карт, плотность и металличность — из material.json", () => {
    const r = inspectMaterialFile(zip("metal-galvanized.zip"));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.format).toBe("appearance/1 · ZIP");
    expect(r.key).toBe("user.metal.galvanized");
    expect(r.def).toEqual({
      name: "Оцинкованная сталь",
      density: 7850,
      color: "#a5a8b1",
      roughness: 0.353,
      metalness: 1,
      clearcoat: 0,
      clearcoatRoughness: 0.05,
      iridescence: 0,
      iridescenceIOR: 1.3,
      iridescenceThickness: [100, 400],
    });
    expect(r.derived).toHaveLength(2);
    expect(r.derived[0]).toContain("basecolor 16×16");
    expect(r.ignored.join(" ")).toContain("карты не накладываются на деталь: normal");
    expect(r.ignored).toContain("граф procmat/1 не исполняется");
    expect(r.warnings).toEqual([]);
  });

  it("дуб: неметалл, лак 0,3 из material.json; карты normal и ao не переносятся", () => {
    const r = inspectMaterialFile(zip("wood-oak.zip"));
    expect(r.ok && r.def).toMatchObject({ color: "#98673b", roughness: 0.632, metalness: 0, density: 720, clearcoat: 0.3 });
    expect(r.ok && r.ignored.join(" ")).toMatch(/normal, ao/);
    expect(r.ok && r.ignored.join(" ")).toContain("ior 1.45");
  });

  it("сталь с картой ORM: шероховатость — канал G, металличность 1 из material.json", () => {
    const r = inspectMaterialFile(zip("metal-steel-orm.zip"));
    expect(r.ok && r.def).toMatchObject({ color: "#bec0c4", roughness: 0.333, metalness: 1, density: 7900 });
    expect(r.ok && r.derived.join(" ")).toContain("orm (канал G)");
  });

  it("пламя без плотности не принимается: масса детали считалась бы по стали", () => {
    const r = inspectMaterialFile(zip("fire-methane.zip"));
    expect(r).toMatchObject({ ok: false, format: "appearance/1 · ZIP" });
    expect(!r.ok && r.error).toContain("нет плотности");
  });

  it("отдельный material.json без карт: цвет задан картой — нужен ZIP", () => {
    const text = new TextDecoder().decode(unzipSync(zip("metal-galvanized.zip"))["material.json"]);
    const r = inspectMaterialText(text);
    expect(r).toMatchObject({ ok: false, format: "appearance/1 · material.json" });
    expect(!r.ok && r.error).toContain("нужен ZIP-пакет");
  });

  it("отдельный material.json с числовыми каналами принимается", () => {
    const text = JSON.stringify({
      schema: "appearance/1",
      id: "Brass CuZn39",
      name: "Латунь",
      scaleMm: 50,
      tiling: 1,
      graph: "graph.json",
      maps: {},
      color: "#C9A85C",
      roughness: 0.3,
      metalness: 1,
      density: 8.45,
    });
    const r = inspectMaterialText(text);
    expect(r.ok && r.key).toBe("user.brass-cuzn39");
    expect(r.ok && r.def).toMatchObject({ color: "#c9a85c", density: 8450 });
    expect(r.ok && r.derived[0]).toContain("кг/дм³ → 8450 кг/м³");
  });

  const rejects: [string, () => Uint8Array, RegExp][] = [
    ["неописанная карта", () => repack("metal-galvanized.zip", (f) => (f["maps/height.png"] = f["maps/normal.png"])), /неописанный файл maps\/height\.png/],
    ["описанная, но отсутствующая карта", () => repack("metal-galvanized.zip", (f) => delete f["maps/normal.png"]), /нет файла maps\/normal\.png/],
    ["плотность не совпадает с графом", () => repack("metal-galvanized.zip", (f) => editMaterial(f, (m) => (m.density = 7900))), /плотность в графе/],
    ["id не совпадает с графом", () => repack("metal-galvanized.zip", (f) => editMaterial(f, (m) => (m.id = "other"))), /граф и material.json не совпадают/],
    ["critical", () => repack("metal-galvanized.zip", (f) => editMaterial(f, (m) => (m.critical = ["x"]))), /critical/],
    ["roughness вне 0…1", () => repack("metal-galvanized.zip", (f) => editMaterial(f, (m) => (m.roughness = 2))), /roughness/],
    ["чужой файл", () => repack("metal-galvanized.zip", (f) => (f["../evil.json"] = strToU8("{}"))), /недопустимый или повторный файл/],
    ["нет graph.json", () => repack("metal-galvanized.zip", (f) => delete f["graph.json"]), /material.json и graph.json/],
    ["битая карта цвета", () => repack("metal-galvanized.zip", (f) => (f["maps/basecolor.png"] = strToU8("not a png"))), /карта basecolor: не PNG/],
    ["обрезанный ZIP", () => zip("metal-galvanized.zip").slice(0, 900), /ZIP/],
  ];
  it.each(rejects)("отклоняется: %s", (_, make, error) => {
    const r = inspectMaterialFile(make());
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(error);
  });

  it("каталог ZIP проверяется до распаковки: больше 32 записей и JSON больше 5 МБ отклоняются", () => {
    const many: Record<string, Uint8Array> = { "material.json": strToU8("{}"), "graph.json": strToU8("{}") };
    for (let i = 0; i < 31; i++) many[`maps/m${String.fromCharCode(97 + (i % 26))}${"x".repeat(Math.floor(i / 26))}.png`] = new Uint8Array(1);
    expect(() => zipDirectory(zipSync(many))).toThrow(/слишком много файлов/);
    const big = zipSync({ "material.json": new Uint8Array(5_000_001), "graph.json": strToU8("{}") });
    expect(() => zipDirectory(big)).toThrow(/JSON больше 5 МБ/);
  });
});

describe("appearance/1 · mapMeans (mat.proto-2 49dfcbd, LABS-017)", () => {
  const means = JSON.parse(readFileSync(join(KIT, "means", "provenance.json"), "utf8"));
  const M = (name: string) => `means/${name}`;
  const materialText = (name: string) => new TextDecoder().decode(unzipSync(zip(M(name)))["material.json"]);
  const editMeans = (name: string, edit: (m: Record<string, unknown>) => void) => repack(M(name), (f) => editMaterial(f, edit));

  it("пакеты побайтно совпадают с записанными sha256 и собраны ревизией с mapMeans", () => {
    for (const [file, sha] of Object.entries(means.outputs as Record<string, string>))
      expect(createHash("sha256").update(readFileSync(join(KIT, "means", file))).digest("hex"), file).toBe(sha);
    expect(means.revision).toMatch(/^49dfcbd[0-9a-f]{33}$/);
    expect(JSON.parse(materialText("metal-galvanized.zip")).mapMeans).toEqual({ baseColor: "#a5a8b1", roughness: 0.353 });
  });

  // Ожидания — те же независимые (Python) средние, что для пакетов без mapMeans: значения обязаны совпасть.
  it.each([
    ["metal-galvanized.zip", { color: "#a5a8b1", roughness: 0.353, metalness: 1, density: 7850 }],
    ["wood-oak.zip", { color: "#98673b", roughness: 0.632, metalness: 0, density: 720, clearcoat: 0.3 }],
    ["metal-steel-orm.zip", { color: "#bec0c4", roughness: 0.333, metalness: 1, density: 7900 }],
  ])("%s: значения mapMeans совпадают с нашими средними карт, расхождений нет", (name, expected) => {
    const r = inspectMaterialFile(zip(M(name)));
    expect(r.ok, r.ok ? "" : r.error).toBe(true);
    if (!r.ok) return;
    expect(r.def).toMatchObject(expected);
    expect(r.def).toEqual((inspectMaterialFile(zip(name)) as { def: MaterialDef }).def);
    expect(r.derived.filter((d) => d.includes("mapMeans пакета")).every((d) => d.includes("совпадает со средним карты"))).toBe(true);
    expect(r.derived.some((d) => d.includes("mapMeans пакета"))).toBe(true);
    expect(r.warnings).toEqual([]);
  });

  it("дуб: затенение mapMeans.ao названо в «Не переносится»", () => {
    const r = inspectMaterialFile(zip(M("wood-oak.zip")));
    expect(r.ok && r.ignored).toContain("затенение mapMeans.ao 0.902 не переносится");
  });

  it("отдельный material.json с mapMeans принимается без ZIP — значения те же", () => {
    const r = inspectMaterialText(materialText("metal-galvanized.zip"));
    expect(r).toMatchObject({ ok: true, format: "appearance/1 · material.json", key: "user.metal.galvanized" });
    expect(r.ok && r.def).toEqual((inspectMaterialFile(zip("metal-galvanized.zip")) as { def: MaterialDef }).def);
    expect(r.ok && r.derived.join(" ")).not.toContain("совпадает");
    expect(r.ok && r.ignored.join(" ")).toContain("карты сведены к средним значениям");
    expect(r.ok && r.ignored.join(" ")).toContain("карты не накладываются на деталь: normal");
  });

  it("пламя с mapMeans, но без плотности по-прежнему не принимается", () => {
    const r = inspectMaterialFile(zip(M("fire-methane.zip")));
    expect(!r.ok && r.error).toContain("нет плотности");
  });

  it("mapMeans расходится с картой: берётся значение пакета, расхождение — в замечаниях", () => {
    const r = inspectMaterialFile(editMeans("metal-galvanized.zip", (m) => ((m.mapMeans as Record<string, unknown>).roughness = 0.9)));
    expect(r.ok && r.def.roughness).toBe(0.9);
    expect(r.ok && r.warnings).toContain("mapMeans.roughness 0.9 расходится со средним карты roughness 0.353 — взято значение пакета");
    const c = inspectMaterialFile(editMeans("metal-galvanized.zip", (m) => ((m.mapMeans as Record<string, unknown>).baseColor = "#A5A8B3")));
    expect(c.ok && c.def.color).toBe("#a5a8b3");
    expect(c.ok && c.warnings.join(" ")).toContain("mapMeans.baseColor #a5a8b3 расходится со средним карты basecolor #a5a8b1");
    // Разница в пределах округления (1/255 цвета) — не расхождение.
    const near = inspectMaterialFile(editMeans("metal-galvanized.zip", (m) => ((m.mapMeans as Record<string, unknown>).baseColor = "#a5a8b2")));
    expect(near.ok && near.warnings).toEqual([]);
  });

  it("лак, заданный картой, переносится из mapMeans.clearcoat", () => {
    const r = inspectMaterialText(
      JSON.stringify({ ...JSON.parse(materialText("wood-oak.zip")), clearcoat: undefined, mapMeans: { baseColor: "#98673b", roughness: 0.632, clearcoat: 0.4 } }),
    );
    expect(r.ok && r.def.clearcoat).toBe(0.4);
    expect(r.ok && r.derived).toContain("лак 0.4 — mapMeans пакета");
  });

  it.each([
    ["значение вне 0…1", (m: Record<string, unknown>) => ((m.mapMeans as Record<string, unknown>).roughness = 1.5)],
    ["неизвестный ключ", (m: Record<string, unknown>) => ((m.mapMeans as Record<string, unknown>).normal = 0.5)],
    ["цвет не #rrggbb", (m: Record<string, unknown>) => ((m.mapMeans as Record<string, unknown>).baseColor = "grey")],
    ["не объект", (m: Record<string, unknown>) => (m.mapMeans = [0.5])],
  ])("некорректный mapMeans отклоняет пакет, как readMapPackage: %s", (_, edit) => {
    const r = inspectMaterialFile(editMeans("metal-galvanized.zip", edit));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain("некорректное поле mapMeans");
  });
});

describe("lab.material/1 (набор material-v1 proto-4)", () => {
  const caseText = (id: string) => suite.cases.find((c: { id: string }) => c.id === id).text as string;

  it("настоящий материал proto-4 с плотностью принимается под ключом user.<id>", () => {
    const r = inspectMaterialText(caseText("native4-real"));
    expect(r.ok && r.format).toBe("lab.material/1");
    expect(r.ok && r.key).toBe("user.zinc_yellow");
    expect(r.ok && r.def).toMatchObject({ color: "#cdb56e", density: 7850, metalness: 1 });
  });

  it("материал без engineering не принимается", () => {
    const doc = JSON.parse(caseText("native4-real"));
    delete doc.engineering;
    delete doc.native;
    const r = inspectMaterialText(JSON.stringify(doc));
    expect(r).toMatchObject({ ok: false, format: "lab.material/1" });
    expect(!r.ok && r.error).toContain("нет плотности");
  });

  it("ошибки схемы передаются как есть", () => {
    const r = inspectMaterialText('{"schema":"lab.material/1","id":""}');
    expect(r.ok).toBe(false);
  });

  it("MT-06: тёмный «металл» принимается с предупреждением", () => {
    const doc = JSON.parse(caseText("native4-real"));
    delete doc.native;
    doc.appearance.baseColor = "#202020";
    const r = inspectMaterialText(JSON.stringify(doc));
    expect(r.ok && r.warnings.join(" ")).toContain("MT-06");
  });
});

describe("ключ и входы", () => {
  it("ключ из id: только безопасные символы, префикс user.", () => {
    expect(userMaterialKey("metal.galvanized")).toBe("user.metal.galvanized");
    expect(userMaterialKey("../../Évil id")).toBe("user.vil-id");
    expect(userMaterialKey("…")).toBe("user.material");
  });
  it("не JSON, не ZIP и чужая схема", () => {
    expect(inspectMaterialText("{")).toMatchObject({ ok: false, error: "не JSON" });
    expect(inspectMaterialText('{"schema":"procmat/1"}')).toMatchObject({ ok: false });
    expect(inspectMaterialFile(new Uint8Array([0xff, 0xfe, 0x00]))).toMatchObject({ ok: false });
  });
});

describe("PNG: средние значения без canvas", () => {
  /** Кодер PNG с заданным фильтром строк — проверка всех пяти фильтров декодера. */
  function encode(w: number, h: number, channels: 1 | 3 | 4, pixel: (x: number, y: number) => number[], filter: number, depth: 8 | 16 = 8) {
    const bpp = channels * (depth / 8);
    const rows: Uint8Array[] = [];
    for (let y = 0; y < h; y++) {
      const row = new Uint8Array(w * bpp);
      for (let x = 0; x < w; x++)
        pixel(x, y).forEach((v, c) => {
          if (depth === 8) row[x * bpp + c] = v;
          else {
            const v16 = v * 257;
            row[x * bpp + c * 2] = v16 >> 8;
            row[x * bpp + c * 2 + 1] = v16 & 0xff;
          }
        });
      rows.push(row);
    }
    const raw = new Uint8Array(h * (w * bpp + 1));
    rows.forEach((row, y) => {
      const prev = y ? rows[y - 1] : new Uint8Array(row.length);
      raw[y * (row.length + 1)] = filter;
      for (let x = 0; x < row.length; x++) {
        const a = x >= bpp ? row[x - bpp] : 0,
          b = prev[x],
          c = x >= bpp ? prev[x - bpp] : 0;
        const p = a + b - c;
        const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
        const pred = [0, a, b, (a + b) >> 1, paeth][filter];
        raw[y * (row.length + 1) + 1 + x] = (row[x] - pred) & 0xff;
      }
    });
    const chunk = (type: string, data: Uint8Array) => {
      const out = new Uint8Array(12 + data.length);
      new DataView(out.buffer).setUint32(0, data.length);
      out.set(strToU8(type), 4);
      out.set(data, 8);
      return out;
    };
    const ihdr = new Uint8Array(13);
    const v = new DataView(ihdr.buffer);
    v.setUint32(0, w);
    v.setUint32(4, h);
    ihdr.set([depth, { 1: 0, 3: 2, 4: 6 }[channels], 0, 0, 0], 8);
    const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlibSync(raw)), chunk("IEND", new Uint8Array())];
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  }
  const pix = (x: number, y: number) => [(x * 37 + y * 11) % 256, (x * 5 + y * 50) % 256, (x * y) % 256, 255];

  it.each([0, 1, 2, 3, 4])("фильтр %i даёт тот же результат", (filter) => {
    const ref = pngMean(encode(13, 7, 4, pix, 0));
    const got = pngMean(encode(13, 7, 4, pix, filter));
    expect(got.mean).toEqual(ref.mean);
    let sum = 0;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 13; x++) sum += pix(x, y)[0];
    expect(got.mean[0]).toBeCloseTo(sum / 91 / 255, 12);
  });

  it("серый, RGB и 16 бит", () => {
    expect(pngMean(encode(4, 4, 1, () => [51], 1)).mean).toEqual([0.2, 0.2, 0.2]);
    expect(pngMean(encode(3, 2, 3, () => [255, 0, 51], 4)).mean).toEqual([1, 0, 0.2]);
    const m16 = pngMean(encode(5, 3, 3, (x) => [x * 50, 10, 200], 2, 16)).mean;
    expect(m16[0]).toBeCloseTo(100 / 255, 10);
  });

  it("палитра, чересстрочность и обрезанный файл отклоняются", () => {
    const base = encode(2, 2, 3, () => [1, 2, 3], 0);
    const palette = base.slice();
    palette[8 + 8 + 9] = 3;
    expect(() => pngMean(palette)).toThrow(/палитрой/);
    const interlaced = base.slice();
    interlaced[8 + 8 + 12] = 1;
    expect(() => pngMean(interlaced)).toThrow(/чересстрочностью/);
    expect(() => pngMean(base.slice(0, base.length - 12))).toThrow(/обрезан/);
  });
});

describe("импортированный материал в движке", () => {
  let deps: BuildDeps;
  beforeAll(async () => {
    deps = { boolean: await createManifoldKernel() };
  });

  it("предлагается в параметре-материале со своим списком и меняет массу по своей плотности", () => {
    const oak = inspectMaterialFile(zip("wood-oak.zip"));
    const galv = inspectMaterialFile(zip("metal-galvanized.zip"));
    if (!oak.ok || !galv.ok) throw new Error("фикстуры не приняты");
    const materials: Record<string, MaterialDef> = { [oak.key]: oak.def, [galv.key]: galv.def };
    const catalog = composeCatalog({}, {}, materials);
    const def = catalog.parts.iso4017;
    const base = { size: "M10", l: 40, grade: "8.8" };
    const zinc = buildPart(def, { ...base, finish: "zinc" }, catalog, deps);
    const asGalv = buildPart(def, { ...base, finish: galv.key }, catalog, deps);
    const asOak = buildPart(def, { ...base, finish: oak.key }, catalog, deps);
    const finish = asOak.paramDescs.find((p) => p.id === "finish")!;
    expect(finish.value).toBe("user.wood.oak");
    expect(finish.options.map((o) => o.value)).toEqual(expect.arrayContaining(["zinc", "user.wood.oak", "user.metal.galvanized"]));
    expect(asGalv.volume).toBeCloseTo(zinc.volume, 6);
    expect(asGalv.mass).toBeCloseTo(zinc.mass, 6); // 7850 = 7850
    expect(asOak.mass).toBeCloseTo((zinc.volume * 720) / 1e6, 6);
    expect(asOak.warnings.join(" ")).not.toContain("Неизвестный материал");
    expect(asOak.bom[0].material).toBe("Дуб");
  });

  it("импорт не может подменить материал каталога: ключи без user. отбрасываются", () => {
    const catalog = composeCatalog({}, {}, { zinc: { density: 1, color: "#000000" } });
    expect(catalog.materials.zinc).toBe(BASE_CATALOG.materials.zinc);
    expect(composeCatalog({}, {}).materials).toBe(BASE_CATALOG.materials);
  });
});
