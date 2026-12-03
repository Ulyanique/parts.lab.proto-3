import fs from "fs";
import path from "path";
import { resolveExtends } from "../src/catalog/extend";
import { buildPart } from "../src/engine/build";
import materials from "../src/catalog/materials.json";
import tables from "../src/catalog/tables.json";
import { signedVolume } from "../src/engine/geom";
import * as THREE from "three";

const dir = path.resolve("src/catalog/parts");
const raw: any = {};
for (const f of fs.readdirSync(dir)) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  raw[d.id] = d;
}
const catalog: any = { materials, tables, parts: resolveExtends(raw), groups: {} };
const only = process.argv[2];
const sizeArg = process.argv[3];
for (const id of Object.keys(catalog.parts)) {
  if (only && only !== id) continue;
  const def = catalog.parts[id];
  const t0 = Date.now();
  try {
    const user: any = {};
    if (sizeArg) user[def.rowParam] = sizeArg;
    const r = buildPart(def, user, catalog);
    const box = new THREE.Box3().setFromObject(r.group);
    const sz = box.getSize(new THREE.Vector3());
    let nan = 0;
    r.group.traverse((o: any) => {
      if (o.isMesh) {
        const a = o.geometry.getAttribute("position").array;
        for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) nan++;
        const n = o.geometry.getAttribute("normal").array;
        for (let i = 0; i < n.length; i++) if (!Number.isFinite(n[i])) nan++;
      }
    });
    console.log(
      `${id.padEnd(11)} ${r.designation.padEnd(48)} tri=${String(r.triangles).padStart(6)} mass=${r.mass.toFixed(2)}g size=${sz.x.toFixed(1)}x${sz.y.toFixed(1)}x${sz.z.toFixed(1)} nan=${nan} t=${Date.now() - t0}ms`
    );
    for (const w of r.warnings) console.log("   ⚠", w);
    if (only) for (const b of r.bom) console.log("   BOM", b.name, "x" + b.qty, b.mass.toFixed(3) + "g", b.material);
  } catch (e: any) {
    console.log(id, "ERROR", e.stack ?? e);
  }
}
void signedVolume;
