import { strFromU8, unzipSync } from "fflate";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { BASE_CATALOG } from "@/catalog";
import { auditMeshData, buildPart, createManifoldKernel, type BuildDeps } from "@/engine";
import { sceneToGroup } from "@/viewer";
import { build3mf, collectBodies, modelXml, weld, xmlEscape } from "@/viewer/export/threeMF";

/** Объём по ориентированным треугольникам (теорема о дивергенции), мм³. */
function signedVolume(v: number[], t: number[]): number {
  let sum = 0;
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k], t[k + 1], t[k + 2]].map((i) => new THREE.Vector3(v[3 * i], v[3 * i + 1], v[3 * i + 2]));
    sum += a.dot(b.clone().cross(c)) / 6;
  }
  return sum;
}

describe("3MF: сварка и XML", () => {
  it("свариваются вершины граней куба (24 → 8), треугольники с повторами отбрасываются", () => {
    const box = new THREE.BoxGeometry(10, 20, 30);
    const { vertices, triangles } = weld(box.getAttribute("position").array, box.getIndex()!.array);
    expect(vertices.length / 3).toBe(8);
    expect(triangles.length / 3).toBe(12);
    expect(signedVolume(vertices, triangles)).toBeCloseTo(6000, 6);
    expect(weld([0, 0, 0, 0, 0, 0, 1, 0, 0], null).triangles).toEqual([]);
  });

  it("экранирует название, задаёт миллиметры и цвет тела", () => {
    const xml = modelXml([{ name: "a<b", color: "#AABBCC", vertices: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangles: [0, 1, 2] }], `Болт "M8" & гайка`);
    expect(xml).toContain('unit="millimeter"');
    expect(xml).toContain("Болт &quot;M8&quot; &amp; гайка");
    expect(xml).toContain('name="a&lt;b"');
    expect(xml).toContain('<base name="#AABBCC" displaycolor="#AABBCC"/>');
    expect(xmlEscape("'")).toBe("&apos;");
  });

  it("пакет содержит обязательные части OPC", () => {
    const files = unzipSync(build3mf([{ name: "x", color: "#999999", vertices: [0, 0, 0, 1, 0, 0, 0, 1, 0], triangles: [0, 1, 2] }], "x"));
    expect(Object.keys(files).sort()).toEqual(["3D/3dmodel.model", "[Content_Types].xml", "_rels/.rels"]);
    expect(strFromU8(files["_rels/.rels"])).toContain('Target="/3D/3dmodel.model"');
    expect(() => build3mf([], "пусто")).toThrow();
  });

  it("зеркальное преобразование не выворачивает тело", () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2));
    mesh.scale.set(-1, 1, 1);
    const [body] = collectBodies(new THREE.Group().add(mesh));
    expect(signedVolume(body.vertices, body.triangles)).toBeCloseTo(8, 6);
  });
});

describe("3MF: детали каталога", () => {
  let deps: BuildDeps;
  beforeAll(async () => {
    deps = { boolean: await createManifoldKernel() };
  });

  it.each([
    ["iso4032", { size: "M12" }],
    ["iso4014", { size: "M8", l: 40 }],
    ["iso15_6000", { size: "6205" }],
  ])("%s: каждое тело замкнуто и согласовано, объём совпадает с движком", (id, params) => {
    const r = buildPart(BASE_CATALOG.parts[id], params, BASE_CATALOG, deps);
    const bodies = collectBodies(sceneToGroup(r.scene));
    expect(bodies.length).toBeGreaterThan(0);
    let volume = 0;
    for (const b of bodies) {
      const a = auditMeshData(b.vertices, b.triangles);
      expect({ name: b.name, open: a.openEdges, nm: a.nonManifoldEdges, wind: a.inconsistentWindingEdges, deg: a.degenerate, dup: a.duplicateTriangles }).toEqual({
        name: b.name, open: 0, nm: 0, wind: 0, deg: 0, dup: 0,
      });
      volume += signedVolume(b.vertices, b.triangles);
    }
    expect(volume / r.volume).toBeCloseTo(1, 4);
  });
});
