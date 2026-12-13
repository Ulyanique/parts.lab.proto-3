import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildHash, readLink } from "@/app/store/urlState";
import {
  BOLT_PAIR,
  boltPairIssues,
  boltPairLinks,
  inspectProto4BoltLink,
} from "@/app/interop/boltPair";
import { BASE_CATALOG } from "@/catalog";
import {
  buildPart,
  buildScope,
  createManifoldKernel,
  resolveParams,
  type BuildDeps,
  type Catalog,
} from "@/engine";

/**
 * Независимый прогон профиля LABS `labs.bolt-pair/1` (автор proto-4, c3ce6ae; профиль не менялся с c637c05) у proto-3.
 *
 * Код proto-4 не исполняется. Сторона proto-4 проверяется по побайтным копиям их данных каталога
 * (`proto4/`: таблица hex_bolt, деталь iso4017, материалы), сторона proto-3 — нашим движком на HEAD.
 * Отдельно повторяются наблюдения proto-4 о нашем коде (`observed-proto3.json`, `observed-browser.json`, снимок fe773e6),
 * и разность масс двух реализаций разложена по причинам (README.md рядом с набором).
 */

const KIT = join(__dirname, "bolt-pair-v1");
const ROOT = join(__dirname, "..", "..");
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));
const provenance = json(join(KIT, "provenance.json"));
const observed = json(join(KIT, "observed-proto3.json"));
const browser = json(join(KIT, "observed-browser.json"));
const p4 = {
  table: json(join(KIT, "proto4/hex_bolt.json")),
  part: json(join(KIT, "proto4/iso4017.json")),
  materials: json(join(KIT, "proto4/materials.json")),
};

const def = BASE_CATALOG.parts[BOLT_PAIR.partId];
const PROTO3 = BOLT_PAIR.peer.params as Record<string, string | number>;

describe("labs.bolt-pair/1 — набор", () => {
  it("копии побайтно совпадают с источником (sha256 из provenance)", () => {
    for (const [source, local] of Object.entries(
      provenance.copies as Record<string, string>,
    )) {
      const sha = createHash("sha256")
        .update(readFileSync(join(ROOT, local)))
        .digest("hex");
      expect({ source, sha }).toEqual({
        source,
        sha: provenance.files[source],
      });
    }
  });

  it("профиль — одна конфигурация ISO 4017 M10×40", () => {
    expect(BOLT_PAIR.schema).toBe("labs.bolt-pair/1");
    expect(BOLT_PAIR.id).toBe("iso4017-m10x40-zinc/1");
    expect(def?.id).toBe("iso4017");
  });
});

describe("labs.bolt-pair/1 — сторона proto-4 по их данным (c3ce6ae)", () => {
  const cols: string[] = p4.table.cols;
  const row = Object.fromEntries(
    cols.map((c, i) => [c, p4.table.rows[BOLT_PAIR.local.values.size][i]]),
  );

  it("параметры и слот профиля — допустимые значения детали proto-4", () => {
    const params = p4.part.params;
    expect(params.std.options.map((o: { v: string }) => o.v)).toContain(
      BOLT_PAIR.local.values.std,
    );
    expect(params.hand.options.map((o: { v: number }) => o.v)).toContain(
      BOLT_PAIR.local.values.hand,
    );
    expect(Object.keys(p4.table.rows)).toContain(BOLT_PAIR.local.values.size);
    expect(row.lmin17).toBeLessThanOrEqual(BOLT_PAIR.local.values.l);
    expect(row.lmax17).toBeGreaterThanOrEqual(BOLT_PAIR.local.values.l);
    expect(p4.part.slots.main.options).toContain(BOLT_PAIR.local.slots.main);
    // При std=ISO размер под ключ берётся из s_iso (у ГОСТ-варианта — s_din, см. EXCHANGE 2026-12-04).
    expect(p4.part.derive.s).toBe("std=='ISO' ? s_iso : s_din");
  });

  it("размеры d, P, s, k строки M10 равны профилю", () => {
    const { d, P, l, s, k } = BOLT_PAIR.dimensionsMm;
    expect({
      d: row.d,
      P: row.P,
      l: BOLT_PAIR.local.values.l,
      s: row.s_iso,
      k: row.k,
    }).toEqual({ d, P, l, s, k });
  });

  it("материал zinc_clear: плотность и поля внешнего вида равны профилю", () => {
    const mat = p4.materials[BOLT_PAIR.local.slots.main];
    expect(mat.density).toBe(BOLT_PAIR.densityKgM3);
    for (const [k, v] of Object.entries(BOLT_PAIR.appearance))
      expect({ k, v: mat[k] }).toEqual({ k, v });
  });
});

describe("labs.bolt-pair/1 — сторона proto-3 нашим движком", () => {
  it("параметры профиля — допустимые значения формы, ничего не поджимается", () => {
    const resolved = resolveParams(def, PROTO3, BASE_CATALOG);
    for (const [k, v] of Object.entries(PROTO3))
      expect({ k, v: resolved[k] }).toEqual({ k, v });
  });

  it("размеры d, P, l, s, k равны профилю", () => {
    const scope = buildScope(
      def,
      resolveParams(def, PROTO3, BASE_CATALOG),
      BASE_CATALOG,
    );
    const { d, P, l, s, k } = scope as Record<string, unknown>;
    expect({ d, P, l, s, k }).toEqual(BOLT_PAIR.dimensionsMm);
  });

  it("материал zinc: плотность и поля внешнего вида равны профилю", () => {
    const mat = BASE_CATALOG.materials[
      String(PROTO3.finish)
    ] as unknown as Record<string, unknown>;
    expect(mat.density).toBe(BOLT_PAIR.densityKgM3);
    for (const [k, v] of Object.entries(BOLT_PAIR.appearance))
      expect({ k, v: mat[k] }).toEqual({ k, v });
  });

  it("boltPairIssues: профиль проходит, любое расхождение называется", () => {
    expect(boltPairIssues(def, PROTO3, BASE_CATALOG, false)).toEqual([]);
    expect(
      boltPairIssues(def, { ...PROTO3, size: "M12" }, BASE_CATALOG, false).join(
        " ",
      ),
    ).toMatch(/size = M10/);
    expect(
      boltPairIssues(
        def,
        { ...PROTO3, finish: "a2" },
        BASE_CATALOG,
        false,
      ).join(" "),
    ).toMatch(/finish = zinc/);
    expect(
      boltPairIssues(
        def,
        { ...PROTO3, grade: "10.9" },
        BASE_CATALOG,
        false,
      ).join(" "),
    ).toMatch(/grade = 8\.8/);
    expect(boltPairIssues(def, PROTO3, BASE_CATALOG, true).join(" ")).toMatch(
      /правка описания/,
    );
    expect(
      boltPairIssues(
        BASE_CATALOG.parts.iso4014,
        PROTO3,
        BASE_CATALOG,
        false,
      ).join(" "),
    ).toMatch(/ISO 4017/);
  });

  it("дрейф каталога (размер, плотность, внешний вид) останавливает перенос", () => {
    const zinc = BASE_CATALOG.materials.zinc;
    const drift = (
      materials: Partial<Catalog["materials"]>,
      rowPatch?: Record<string, number>,
    ): Catalog => {
      const tables = structuredClone(BASE_CATALOG.tables);
      const parts = { ...BASE_CATALOG.parts };
      if (rowPatch) {
        const base = parts.iso4017;
        parts.iso4017 = {
          ...base,
          rows: { ...base.rows, M10: { ...base.rows?.M10, ...rowPatch } },
        } as typeof base;
      }
      return {
        ...BASE_CATALOG,
        tables,
        parts,
        materials: {
          ...BASE_CATALOG.materials,
          ...materials,
        } as Catalog["materials"],
      };
    };
    const issues = (c: Catalog) =>
      boltPairIssues(c.parts.iso4017, PROTO3, c, false).join(" ");
    expect(issues(drift({ zinc: { ...zinc, roughness: 0.35 } }))).toMatch(
      /roughness/,
    );
    expect(
      issues(
        drift({ zinc: { ...zinc, micro: { ...zinc.micro!, bump: 0.005 } } }),
      ),
    ).toMatch(/micro/);
    expect(issues(drift({ zinc: { ...zinc, density: 7860 } }))).toMatch(
      /Плотность/,
    );
    expect(issues(drift({}, { s: 17 }))).toMatch(/Размер s = 17/);
    // Порядок ключей объекта не важен: те же значения — тот же материал.
    const { scale, bump, rough, mottle, mottleAmp, tint } = zinc.micro!;
    expect(
      issues(
        drift({
          zinc: {
            ...zinc,
            micro: { tint, mottleAmp, mottle, rough, bump, scale },
          },
        }),
      ),
    ).toBe("");
  });
});

describe("labs.bolt-pair/1 — повтор наблюдений proto-4 о proto-3", () => {
  it("ссылки профиля совпадают с observed-proto3.json", () => {
    expect(boltPairLinks.proto3).toBe(observed.links.peer);
    expect(boltPairLinks.proto4).toBe(observed.links.local);
  });

  it("наш читатель открывает ссылку proto-3 из профиля с теми же параметрами", () => {
    const link = readLink(boltPairLinks.proto3, "", BASE_CATALOG);
    expect(link?.partId).toBe("iso4017");
    expect(resolveParams(def, link!.params, BASE_CATALOG)).toMatchObject(
      observed.peerResult.params,
    );
  });

  it("наш писатель опускает умолчания — та же сокращённая ссылка, что видел proto-4, и обратное чтение", () => {
    const hash = buildHash(def, PROTO3, BASE_CATALOG);
    expect(hash).toBe(observed.peerResult.nativeWriterHash);
    expect(
      resolveParams(
        def,
        readLink(hash, "", BASE_CATALOG)!.params,
        BASE_CATALOG,
      ),
    ).toMatchObject(PROTO3);
  });

  it("обычный читатель не переводит ключи proto-4: std, hand, m_main пропускаются (URL-STATE)", () => {
    // Поэтому перенос из proto-4 — только через inspectProto4BoltLink, а не через адресную строку.
    const right = readLink(boltPairLinks.proto4, "", BASE_CATALOG);
    const left = readLink(
      boltPairLinks.proto4.replace("hand=1", "hand=-1"),
      "",
      BASE_CATALOG,
    );
    expect(right).toEqual(left);
    expect(right?.params).not.toHaveProperty("finish", "zinc_clear");
  });
});

describe("labs.bolt-pair/1 — приём ссылки proto-4", () => {
  const ok = { partId: "iso4017", params: PROTO3 };

  it("принимает нативный hash proto-4 и полный адрес с ним", () => {
    expect(inspectProto4BoltLink(boltPairLinks.proto4)).toEqual(ok);
    expect(
      inspectProto4BoltLink(
        `  https://example.org/parts/${boltPairLinks.proto4}  `,
      ),
    ).toEqual(ok);
  });

  it.each([
    ["сокращённая ссылка (умолчания)", "#iso4017?size=M10&l=40"],
    ["левая резьба", boltPairLinks.proto4.replace("hand=1", "hand=-1")],
    [
      "другой материал",
      boltPairLinks.proto4.replace("zinc_clear", "black_oxide"),
    ],
    ["другой стандарт", boltPairLinks.proto4.replace("std=ISO", "std=DIN")],
    ["лишнее поле", `${boltPairLinks.proto4}&grade=8.8`],
    ["повтор поля", `${boltPairLinks.proto4}&l=40`],
    ["другая деталь", boltPairLinks.proto4.replace("#iso4017", "#iso4014")],
    ["ссылка proto-3", boltPairLinks.proto3],
    ["адрес с запросом", `https://example.org/?x=1${boltPairLinks.proto4}`],
    ["учётные данные", `https://u:p@example.org/${boltPairLinks.proto4}`],
    ["не http(s)", `javascript:alert(1)${boltPairLinks.proto4}`],
    [
      "запрос proto-4 вместо hash",
      "https://example.org/?part=iso4017&p.size=M10&p.l=40&m.main=zinc_clear",
    ],
    ["битый id", "#%E0%A4%A?std=ISO"],
    ["слишком длинный текст", boltPairLinks.proto4 + "&".repeat(16384)],
  ])("отклоняет: %s", (_name, text) => {
    expect(() => inspectProto4BoltLink(text)).toThrow();
  });
});

/**
 * Масса: proto-4 записал в браузере 31,322531 г / 3990,131357 мм³ у нас и 30,431407 г / 3876,612306 мм³
 * у себя (draft) — разница 113,52 мм³ при одинаковой плотности. Здесь — повтор нашей стороны и разбор нашей
 * части разницы; сторона proto-4 разобрана их кодом на c3ce6ae отдельно (README.md, таблица), в тест не входит:
 * их код у нас не исполняется. Подгонять плотность или геометрию ради совпадения массы нельзя.
 */
describe("labs.bolt-pair/1 — масса и объём (наблюдение proto-4 в браузере)", () => {
  let deps: BuildDeps;
  const build = (l: number) =>
    buildPart(def!, { ...PROTO3, l }, BASE_CATALOG, deps);

  it("наш движок отличается от записи proto-4 (снимок fe773e6) только поправкой диагоналей резьбы", async () => {
    deps = { boolean: await createManifoldKernel() };
    const r = build(40);
    expect(browser.peer.params).toEqual(PROTO3);
    // Итерация 21: четырёхугольники винтовой сетки в нечётных столбцах делятся другой диагональю
    // (tests/engine/threadVolume.test.ts). Это убирает смещение +0,017 % объёма резьбы при N = 64:
    // −0,415 мм³ у M10×40. Запись proto-4 остаётся как есть — это наблюдение прежнего снимка.
    const diagonalShift = r.volume - browser.peer.volumeMm3;
    expect(diagonalShift).toBeLessThan(-0.4);
    expect(diagonalShift).toBeGreaterThan(-0.43);
    expect(r.volume).toBeCloseTo(3989.716084, 5);
    expect(r.mass).toBeCloseTo(31.319271, 5);
    expect(r.mass - browser.peer.massG).toBeCloseTo((diagonalShift * BOLT_PAIR.densityKgM3) / 1e6, 9);
    expect(r.triangles).toBe(19906);
    expect(browser.peer.triangles).toBe(19914);
    // Плотность из массы и объёма — та же, что в профиле (7850 кг/м³).
    expect((r.mass / r.volume) * 1e6).toBeCloseTo(BOLT_PAIR.densityKgM3, 6);
  });

  it("резьба на 10 мм — основной профиль ISO 68-1 (впадина d1, без допуска 6g); потеря на хордах < 0,2 %", () => {
    const perTen = build(50).volume - build(40).volume;
    // Площадь сечения основного профиля, усреднённая за шаг: вершина P/8 на d/2, впадина P/4 на d1/2.
    const d = 10;
    const P = 1.5;
    const rmaj = d / 2;
    const rt = rmaj - 0.625 * (Math.sqrt(3) / 2) * P;
    const x1 = P / 2 - P / 16 - (rmaj - rt) * Math.tan(Math.PI / 6);
    const knots: [number, number][] = [
      [0, rt],
      [x1, rt],
      [P / 2 - P / 16, rmaj],
      [P / 2 + P / 16, rmaj],
      [P - x1, rt],
      [P, rt],
    ];
    // Интеграл π·r(z)² по кусочно-линейному профилю за шаг: точная формула для линейного r.
    let area = 0;
    for (let i = 1; i < knots.length; i++) {
      const [z0, r0] = knots[i - 1];
      const [z1, r1] = knots[i];
      area += (Math.PI * (z1 - z0) * (r0 * r0 + r0 * r1 + r1 * r1)) / 3;
    }
    const analytic = (area / P) * 10;
    expect(analytic).toBeCloseTo(651.415, 2);
    expect(perTen).toBeLessThan(analytic);
    expect((analytic - perTen) / analytic).toBeLessThan(0.002);
  });

  it("разница с proto-4 собирается из названных причин (суммы таблицы README.md)", () => {
    // Слагаемые — мм³ на l = 40, draft proto-4 (их код, c3ce6ae); сверяется только арифметика таблицы и наш итог.
    const thread = {
      root: 19.6,
      allowance6g: 17.9,
      esOnRadius: 17.8,
      tessellation: 9.1,
    };
    const headAndEnds = {
      washerFace: 32.9,
      dw: 0.9,
      headOther: 0.5,
      neck: 13.0,
      tip: 1.8,
    };
    const sum = (o: Record<string, number>) =>
      Object.values(o).reduce((a, b) => a + b, 0);
    expect(sum(thread)).toBeCloseTo(64.4, 1);
    expect(sum(headAndEnds)).toBeCloseTo(49.1, 1);
    expect(sum(thread) + sum(headAndEnds)).toBeCloseTo(
      browser.difference.volumeMm3,
      0,
    );
    expect(browser.peer.volumeMm3 - browser.local.volumeMm3).toBeCloseTo(
      browser.difference.volumeMm3,
      6,
    );
  });
});
