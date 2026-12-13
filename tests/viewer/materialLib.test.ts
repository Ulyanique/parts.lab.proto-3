import { describe, expect, it } from "vitest";
import type { MaterialDef } from "@/engine";
import { MaterialLib } from "@/viewer/materials/MaterialLib";

describe("MaterialLib.setDefs — импортированные материалы во вьюере", () => {
  it("сбрасывает кэш только у изменившихся ключей", () => {
    const zinc: MaterialDef = { color: "#bdc5cd", metalness: 1, roughness: 0.3 };
    const oak: MaterialDef = { color: "#98673b", metalness: 0, roughness: 0.6 };
    const lib = new MaterialLib({ zinc, "user.oak": oak });
    const z = lib.get("zinc");
    const o = lib.get("user.oak");
    let disposed = 0;
    o.addEventListener("dispose", () => disposed++);

    lib.setDefs({ zinc, "user.oak": { ...oak, color: "#7a5230" } });
    expect(lib.get("zinc")).toBe(z);
    const o2 = lib.get("user.oak");
    expect(o2).not.toBe(o);
    expect(disposed).toBe(1);
    expect(o2.color.getHexString()).toBe("7a5230");

    // Удалённый ключ: материал освобождается, запрос даёт запасной.
    lib.setDefs({ zinc });
    expect(lib.get("user.oak").color.getHexString()).toBe("999999");
  });
});
