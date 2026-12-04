import { readFileSync } from "node:fs";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { fromLabMaterial, parseLabMaterial, SHARED_DIALECT, toLabMaterial } from "@/catalog/labMaterial";

const schema = JSON.parse(readFileSync("standards/schemas/lab-material.schema.json", "utf8"));
const validate = new Ajv({ strict: false }).compile(schema);
const materials = Object.entries(BASE_CATALOG.materials);

/** Реальный пакет proto-4 (standards/examples/parts-material.json, 059fa0b): жёлтый цинк. */
const P4_ZINC_YELLOW = {
  schema: "lab.material/1",
  id: "zinc_yellow",
  name: "Сталь, цинк жёлтый (хромат)",
  source: { project: "parts-4" },
  appearance: {
    baseColor: "#cdb56e",
    metalness: 1.0,
    roughness: 0.27,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    iridescence: 0.5,
    iridescenceIOR: 1.5,
    iridescenceThicknessNm: [300, 420],
  },
  engineering: { densityKgM3: 7850 },
  native: {
    dialect: "parts-lab.proto-4/material",
    version: 1,
    document: {
      name: "Сталь, цинк жёлтый (хромат)",
      family: "Сталь с покрытием",
      color: "#cdb56e",
      metalness: 1.0,
      roughness: 0.27,
      density: 7850,
      micro: { scale: 22, bump: 0.004, rough: 0.08, mottle: 2.42, mottleAmp: 0.054, tint: 0.05 },
      clearcoat: 0.2,
      clearcoatRoughness: 0.3,
      iridescence: 0.5,
      iridescenceIOR: 1.5,
      iridescenceThickness: [300, 420],
      cover: 0.6,
    },
  },
};

describe("lab.material/1 (LABS MT-10 … MT-15)", () => {
  it.each(materials)("%s: экспорт проходит JSON Schema и читается обратно без потерь", (id, def) => {
    const doc = toLabMaterial(id, def);
    expect(validate(doc), JSON.stringify(validate.errors)).toBe(true);
    const back = parseLabMaterial(JSON.stringify(doc));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.id).toBe(id);
    expect(back.losses).toEqual([]);
    expect(back.def).toEqual({ ...def, name: def.name ?? id, color: def.color?.toLowerCase() });
  });

  it("плотность — кг/м³ в engineering, микрорельеф — только в native, appearance самодостаточен", () => {
    const doc = toLabMaterial("zinc", BASE_CATALOG.materials.zinc);
    expect(doc.engineering?.densityKgM3).toBeGreaterThan(1000);
    expect(doc.appearance).not.toHaveProperty("micro");
    expect(doc.native?.document).toHaveProperty("micro");
  });

  it("читает пакет proto-4: берёт appearance и плотность, сообщает о потерях", () => {
    expect(validate(P4_ZINC_YELLOW), JSON.stringify(validate.errors)).toBe(true);
    const r = fromLabMaterial(P4_ZINC_YELLOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.def).toMatchObject({ color: "#cdb56e", metalness: 1, roughness: 0.27, density: 7850, iridescenceThickness: [300, 420] });
    expect(r.losses.join(" ")).toContain("parts-lab.proto-4/material");
  });

  it("общий диалект parts-lab/material (LABS-023) читается без потерь, как родной", () => {
    const doc = structuredClone(toLabMaterial("zinc", BASE_CATALOG.materials.zinc));
    doc.native!.dialect = SHARED_DIALECT;
    doc.source = { project: "parts.lab.proto-2" };
    expect(validate(doc), JSON.stringify(validate.errors)).toBe(true);
    const r = fromLabMaterial(doc);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.losses).toEqual([]);
    expect(r.def).toEqual(BASE_CATALOG.materials.zinc);
    // Те же правила, что у родного: без engineering схема и читатель отклоняют документ одинаково.
    const bare = structuredClone(doc);
    delete bare.engineering;
    expect(validate(bare)).toBe(false);
    expect(fromLabMaterial(bare).ok).toBe(false);
  });

  it("родной документ, расходящийся с переносимыми секциями, отклоняется (7.85 против 7850)", () => {
    const doc = toLabMaterial("zinc", BASE_CATALOG.materials.zinc);
    const bad = structuredClone(doc);
    bad.engineering = { densityKgM3: 7.85 };
    expect(fromLabMaterial(bad).ok).toBe(false);
    const bad2 = structuredClone(doc);
    bad2.appearance!.roughness = 0.9;
    expect(fromLabMaterial(bad2).ok).toBe(false);
  });

  it("граф mat.lab без appearance не принимается: нужен адаптер", () => {
    const graph = { schema: "lab.material/1", id: "steel", name: "Сталь", source: { project: "mat-2" }, native: { dialect: "procmat/graph", version: 1, document: { nodes: [] } } };
    expect(validate(graph)).toBe(true);
    expect(fromLabMaterial(graph).ok).toBe(false);
  });

  it("лимиты: размер, опасные ключи", () => {
    expect(parseLabMaterial("x".repeat(500_001)).ok).toBe(false);
    expect(parseLabMaterial('{"__proto__":{"a":1}}').ok).toBe(false);
  });

  const ok = { schema: "lab.material/1", id: "a", name: "A", source: { project: "t" } };
  const pbr = { baseColor: "#000000", metalness: 0, roughness: 0.5 };
  it.each([
    [{ ...ok, schema: "lab.material/2", appearance: pbr }],
    [{ ...ok, id: "A B", appearance: pbr }],
    [{ ...ok, appearance: { ...pbr, baseColor: "red" } }],
    [{ ...ok, appearance: { ...pbr, metalness: 2 } }],
    [{ ...ok }],
    [{ ...ok, appearance: pbr, engineering: { densityKgM3: -1 } }],
    [{ ...ok, appearance: pbr, vendor: {} }],
    [{ ...ok, appearance: pbr, native: { dialect: "unknown/x", version: 1, document: {} } }],
    [{ ...ok, appearance: pbr, native: { dialect: "parts-lab.proto-3/material", version: 1, document: { name: "A", color: "#000000", metalness: 0, roughness: 0.5, density: 1000, extra: 1 } } }],
  ])("ошибочный документ отклоняют и адаптер, и JSON Schema: %j", (doc) => {
    expect(fromLabMaterial(doc).ok).toBe(false);
    expect(validate(doc)).toBe(false);
  });
});
