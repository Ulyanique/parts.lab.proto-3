import { describe, expect, it } from "vitest";
import { composeCatalogSafe } from "@/catalog";
import { buildHash, readLink } from "@/app/store/urlState";
import { optionList } from "@/engine/params";

const { catalog } = composeCatalogSafe({}, {});
const def = (id: string) => catalog.parts[id];
const hashOf = (id: string, user?: Record<string, unknown>) => buildHash(def(id), user, catalog);

describe("состояние детали в адресе страницы", () => {
  it("в хэш попадают только параметры, отличные от умолчаний, в порядке описания детали", () => {
    expect(hashOf("iso4014")).toBe("#iso4014");
    expect(hashOf("iso4014", { size: "M12", l: 60 })).toBe("#iso4014");
    expect(hashOf("iso4014", { finish: "a2", l: 80 })).toBe("#iso4014?l=80&finish=a2");
    // Значение вне диапазона в хэше уже ограничено — как в построенной модели.
    expect(hashOf("iso4014", { l: 9999 })).toBe("#iso4014?l=400");
  });

  it("хэш читается обратно в те же параметры (круговая проверка по всему каталогу)", () => {
    for (const id of Object.keys(catalog.parts)) {
      const params = def(id).params ?? [];
      const user: Record<string, unknown> = {};
      // Для каждого параметра — последнее допустимое значение (обычно не умолчание).
      for (const p of params) {
        if (p.type === "number") user[p.id] = p.max ?? p.default;
        else user[p.id] = optionList(def(id), p, catalog).at(-1)?.value ?? p.default;
      }
      const hash = hashOf(id, user);
      const link = readLink(hash, "", catalog);
      expect(link?.partId).toBe(id);
      expect(hashOf(id, link?.params)).toBe(hash);
      expect(readLink(hashOf(id), "", catalog)).toEqual({ partId: id, params: {} });
    }
  });

  it("неизвестная деталь или пустой адрес — ссылки нет, остаётся рабочее место", () => {
    expect(readLink("", "", catalog)).toBeNull();
    expect(readLink("#", "", catalog)).toBeNull();
    expect(readLink("#нет-такой", "", catalog)).toBeNull();
    expect(readLink("#%E0%A4%A", "", catalog)).toBeNull();
  });

  it("недопустимые значения отбрасываются, числа ограничиваются, лишние ключи игнорируются", () => {
    expect(readLink("#iso4032?size=M99&grade=8&finish=gold&foo=1", "", catalog)).toEqual({ partId: "iso4032", params: {} });
    expect(readLink("#iso4014?l=abc", "", catalog)?.params).toEqual({});
    expect(readLink("#iso4014?l=1", "", catalog)?.params).toEqual({ l: 4 });
    expect(readLink("#iso4032?size=M16&grade=10", "", catalog)?.params).toEqual({ size: "M16", grade: "10" });
  });

  it("понимает записи материала соседних прототипов: proto-1 material=, proto-2 m_<слот>, proto-4 ?part=", () => {
    // proto-1: единственный параметр-материал.
    expect(readLink("#iso4032?material=a2", "", catalog)?.params).toEqual({ finish: "a2" });
    // proto-2: слот с именем параметра и слот с другим именем при единственном материале.
    expect(readLink("#iso4032?m_finish=black", "", catalog)?.params).toEqual({ finish: "black" });
    expect(readLink("#iso4032?m_body=brass", "", catalog)?.params).toEqual({ finish: "brass" });
    // proto-4: запрос вместо хэша; хэш, если он есть, важнее.
    expect(readLink("", "?part=iso4014&p.l=90&m.body=a2", catalog)).toEqual({ partId: "iso4014", params: { l: 90, finish: "a2" } });
    expect(readLink("#iso4032", "?part=iso4014&p.l=90", catalog)?.partId).toBe("iso4032");
    // Явный параметр важнее записи соседа.
    expect(readLink("#iso4032?finish=plain&material=a2", "", catalog)?.params).toEqual({ finish: "plain" });
  });

  it("id детали кодируется: хэш proto-2 с encodeURIComponent читается", () => {
    expect(readLink(`#${encodeURIComponent("iso4032")}?size=M8`, "", catalog)?.params).toEqual({ size: "M8" });
  });
});
