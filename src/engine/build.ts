import * as THREE from "three";
import { ev, num, makeScope, fmt, fmtNum, Scope } from "./expr";
import {
  applyFillets,
  boxGeometry,
  csgOp,
  extrudeGeometry,
  finalizeGeometry,
  revolveGeometry,
  signedVolume,
  sphereGeometry,
  threadGeometry,
  ClipSpec,
  V2,
} from "./geom";

// ───────────────────────── Типы ─────────────────────────

export interface Catalog {
  materials: Record<string, any>;
  tables: Record<string, any>;
  parts: Record<string, any>;
  groups: Record<string, string>;
}

export interface BomRow {
  name: string;
  qty: number;
  mass: number; // г, одной штуки
  material: string;
  volume: number; // мм³, одной штуки
}

export interface ParamDesc {
  id: string;
  label: string;
  type: "select" | "number" | "material";
  options: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  value: any;
  stdMin?: number;
  stdMax?: number;
  series?: number[];
  unit?: string;
}

export interface BuildResult {
  group: THREE.Group;
  bom: BomRow[];
  mass: number; // г
  volume: number; // мм³
  params: Record<string, any>;
  paramDescs: ParamDesc[];
  dims: { id: string; label: string; value: string; unit: string }[];
  designation: string;
  warnings: string[];
  triangles: number;
}

interface Ctx {
  catalog: Catalog;
  cache: Map<string, Node>;
  forceMat: string | null;
  warnings: string[];
  triangles: number;
}

interface Node {
  group: THREE.Group;
  bom: BomRow[];
}

const PLACEHOLDER = new THREE.MeshStandardMaterial({ color: 0x888888 });

// ───────────────────────── Параметры и таблицы ─────────────────────────

function optionList(def: any, p: any, catalog: Catalog): { value: string; label: string }[] {
  if (p.type === "material") {
    return (p.options ?? Object.keys(catalog.materials)).map((k: string) => ({
      value: k,
      label: catalog.materials[k]?.name ?? k,
    }));
  }
  if (p.options) return p.options.map((o: any) => (typeof o === "string" ? { value: o, label: o } : o));
  if (p.from === "rows") return Object.keys(getRows(def, catalog)).map((k) => ({ value: k, label: k }));
  return [];
}

export function getRows(def: any, catalog: Catalog): Record<string, any> {
  const base = def.table ? catalog.tables[def.table] ?? {} : {};
  const rows = def.rows ?? base;
  const out: Record<string, any> = {};
  for (const k of Object.keys(rows)) out[k] = { ...(base[k] ?? {}), ...(def.rows ? def.rows[k] : {}) };
  return out;
}

export function resolveParams(def: any, user: Record<string, any> | undefined, catalog: Catalog) {
  const params: Record<string, any> = {};
  for (const p of def.params ?? []) {
    let v = user?.[p.id];
    if (v === undefined || v === null || v === "") v = p.default;
    if (p.type === "number") {
      v = Number(v);
      if (!Number.isFinite(v)) v = Number(p.default);
      if (p.min !== undefined) v = Math.max(p.min, v);
      if (p.max !== undefined) v = Math.min(p.max, v);
    } else {
      const opts = optionList(def, p, catalog).map((o) => o.value);
      if (opts.length && !opts.includes(String(v))) v = opts.includes(String(p.default)) ? p.default : opts[0];
    }
    params[p.id] = v;
  }
  return params;
}

function buildScope(def: any, params: Record<string, any>, catalog: Catalog): Scope {
  const scope = makeScope({});
  if (def.rowParam) {
    const rows = getRows(def, catalog);
    const row = rows[params[def.rowParam]];
    if (row) Object.assign(scope, row);
  }
  Object.assign(scope, params);
  for (const [k, expr] of Object.entries(def.vars ?? {})) scope[k] = ev(expr, scope);
  return scope;
}

// ───────────────────────── Твёрдые тела ─────────────────────────

function evalProfile(items: any[], scope: Scope): { pts: V2[]; fil: number[] } {
  const pts: V2[] = [];
  const fil: number[] = [];
  const push = (it: any) => {
    if (Array.isArray(it)) {
      pts.push([num(it[0], scope, "r"), num(it[1], scope, "z")]);
      fil.push(it[2] === undefined ? 0 : num(it[2], scope, "радиус скругления"));
    } else if (it && typeof it === "object") {
      if (it.if !== undefined && !ev(it.if, scope)) return;
      if (it.pts) it.pts.forEach(push);
      else if (it.arc) {
        const a = it.arc;
        const c = ev(a.c, scope) as number[];
        const r = num(a.r, scope, "радиус дуги");
        const a0 = (num(a.a0, scope) * Math.PI) / 180;
        const a1 = (num(a.a1, scope) * Math.PI) / 180;
        const n = Math.max(2, Math.round(a.n !== undefined ? num(a.n, scope) : Math.abs(a1 - a0) / (Math.PI / 24)));
        for (let i = 0; i <= n; i++) {
          const t = a0 + ((a1 - a0) * i) / n;
          pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]);
          fil.push(0);
        }
      }
    }
  };
  items.forEach(push);
  return { pts, fil };
}

function autoSeg(rmax: number, tol: number, min: number, max: number): number {
  const n = Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - tol / Math.max(rmax, 1e-3))));
  return Math.min(max, Math.max(min, Math.ceil(n / 4) * 4));
}

function baseGeom(spec: any, scope: Scope): THREE.BufferGeometry {
  switch (spec.op) {
    case "revolve": {
      const { pts: p0, fil: f0 } = evalProfile(spec.profile, scope);
      let pts = p0,
        fil = f0;
      let closed = spec.closed ?? (pts[0][0] > 1e-6 || pts[pts.length - 1][0] > 1e-6);
      if (closed && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-9) {
        pts = pts.slice(0, -1);
        fil = fil.slice(0, -1);
      }
      const rmax = Math.max(...pts.map((p) => p[0]));
      const poly = applyFillets(pts, fil, closed);
      let clip: ClipSpec | undefined;
      if (spec.clip) {
        clip = {
          sides: Math.round(num(spec.clip.sides, scope)),
          af: num(spec.clip.af, scope, "размер под ключ"),
          rot: (num(spec.clip.rot ?? 0, scope) * Math.PI) / 180,
          perSide: Math.round(num(spec.clip.n ?? 14, scope)),
        };
      }
      const seg = spec.seg !== undefined ? Math.round(num(spec.seg, scope)) : autoSeg(rmax, 0.015, 56, 160);
      return revolveGeometry(poly, closed, seg, clip);
    }
    case "thread": {
      const prof = (spec.profile as any[]).map((p) => [num(p[0], scope), num(p[1], scope)] as V2);
      const pitch = num(spec.pitch, scope, "шаг резьбы");
      const rmax = Math.max(...prof.map((p) => p[1]));
      return threadGeometry({
        profile: prof,
        pitch,
        z0: num(spec.z0, scope),
        z1: num(spec.z1, scope),
        nTheta: spec.seg !== undefined ? Math.round(num(spec.seg, scope)) : autoSeg(rmax, 0.02, 64, 112),
        left: spec.left === true,
      });
    }
    case "sphere":
      return sphereGeometry(num(spec.r, scope, "радиус"), spec.seg ?? 40);
    case "box": {
      const s = ev(spec.size, scope) as number[];
      return boxGeometry(s[0], s[1], s[2]);
    }
    case "extrude": {
      return extrudeGeometry({
        shape: spec.shape ?? "rect",
        w: num(spec.w, scope),
        h: num(spec.h, scope),
        radius: spec.radius !== undefined ? num(spec.radius, scope) : 0,
        points: spec.points ? (ev(spec.points, scope) as V2[]) : undefined,
        depth: num(spec.depth, scope),
        bevel: spec.bevel !== undefined ? num(spec.bevel, scope) : 0,
      });
    }
    case "csg": {
      const a = specGeoms(spec.a, scope)[0];
      const bl = Array.isArray(spec.b) ? spec.b : [spec.b];
      const bs = bl.flatMap((b: any) => specGeoms(b, scope));
      if (!a) throw new Error("csg: базовое тело отсутствует");
      return bs.length ? csgOp(spec.mode ?? "subtract", a, bs) : a;
    }
    default:
      throw new Error(`Неизвестная операция «${spec.op}»`);
  }
}

function specGeoms(spec: any, scope: Scope): THREE.BufferGeometry[] {
  if (spec.if !== undefined && !ev(spec.if, scope)) return [];
  const g = baseGeom(spec, scope);
  if (spec.pos || spec.rot) {
    const p = spec.pos ? (ev(spec.pos, scope) as number[]) : [0, 0, 0];
    const r = spec.rot ? (ev(spec.rot, scope) as number[]) : [0, 0, 0];
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler((r[0] * Math.PI) / 180, (r[1] * Math.PI) / 180, (r[2] * Math.PI) / 180, "XYZ")
    );
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(1, 1, 1)));
  }
  const arr = spec.array;
  if (!arr) return [g];
  const count = Math.round(num(arr.count, scope, "число элементов"));
  const out: THREE.BufferGeometry[] = [];
  if (arr.type === "linear") {
    const st = ev(arr.step, scope) as number[];
    for (let i = 0; i < count; i++) out.push(g.clone().translate(st[0] * i, st[1] * i, st[2] * i));
  } else {
    const start = arr.start !== undefined ? num(arr.start, scope) : 0;
    const step = arr.step !== undefined ? num(arr.step, scope) : 360 / count;
    const axis = arr.axis === "x" ? new THREE.Vector3(1, 0, 0) : arr.axis === "y" ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < count; i++) {
      const c = g.clone();
      c.applyMatrix4(new THREE.Matrix4().makeRotationAxis(axis, ((start + step * i) * Math.PI) / 180));
      out.push(c);
    }
  }
  return out;
}

// ───────────────────────── Узел детали ─────────────────────────

function matKeyOf(spec: any, scope: Scope, ctx: Ctx): string {
  if (ctx.forceMat) return ctx.forceMat;
  let m = spec.material ?? "steel";
  if (typeof m === "string" && m.startsWith("$")) m = scope[m.slice(1)];
  return String(m);
}

function aggregate(rows: BomRow[]): BomRow[] {
  const out: BomRow[] = [];
  for (const r of rows) {
    const f = out.find((x) => x.name === r.name && x.material === r.material && Math.abs(x.mass - r.mass) < 1e-9);
    if (f) f.qty += r.qty;
    else out.push({ ...r });
  }
  return out;
}

function buildBody(def: any, scope: Scope, ctx: Ctx, name: string): Node {
  const group = new THREE.Group();
  group.name = name;
  const bom: BomRow[] = [];

  // собственные тела
  let ownMass = 0,
    ownVol = 0;
  const mats = new Set<string>();
  for (const spec of def.solids ?? []) {
    if (spec.if !== undefined && !ev(spec.if, scope)) continue;
    const geoms = specGeoms(spec, scope);
    const mk = matKeyOf(spec, scope, ctx);
    const density = ctx.catalog.materials[mk]?.density ?? 7850;
    geoms.forEach((raw, i) => {
      const vol = signedVolume(raw);
      const fin = finalizeGeometry(raw, spec.crease ?? 28, spec.uv ?? (ctx.catalog.materials[mk]?.uv ?? "turned"));
      ctx.triangles += (fin.index ? fin.index.count : fin.getAttribute("position").count) / 3;
      const mesh = new THREE.Mesh(fin, PLACEHOLDER);
      mesh.name = (spec.name ?? spec.op) + (geoms.length > 1 ? `_${i + 1}` : "");
      mesh.userData.mat = mk;
      group.add(mesh);
      ownVol += vol;
      ownMass += vol * density * 1e-6;
      mats.add(ctx.catalog.materials[mk]?.name ?? mk);
    });
  }
  if (ownVol > 0) {
    bom.push({ name, qty: 1, mass: ownMass, volume: ownVol, material: [...mats].join(" / ") });
  }

  // вложенные компоненты
  for (const child of def.children ?? []) {
    if (child.if !== undefined && !ev(child.if, scope)) continue;
    let node: Node;
    let cname: string;
    const saveForce = ctx.forceMat;
    if (child.material) ctx.forceMat = String(child.material);
    if (child.ref) {
      const cdef = ctx.catalog.parts[child.ref];
      if (!cdef) throw new Error(`Не найдена деталь «${child.ref}»`);
      const args: Record<string, any> = {};
      for (const [k, v] of Object.entries(child.args ?? {})) args[k] = ev(v, scope);
      const ck = `${child.ref}|${JSON.stringify(args)}|${ctx.forceMat}`;
      let cached = ctx.cache.get(ck);
      if (!cached) {
        cached = buildPartNode(cdef, args, ctx);
        ctx.cache.set(ck, cached);
      }
      node = cached;
      cname = child.name ?? cdef.title ?? child.ref;
    } else {
      cname = child.name ?? "Компонент";
      node = buildBody(child, scope, ctx, cname);
    }
    ctx.forceMat = saveForce;

    const at = child.at ? (ev(child.at, scope) as number[]) : [0, 0, 0];
    const rot = child.rot ? (ev(child.rot, scope) as number[]) : [0, 0, 0];
    const pat = child.pattern;
    const count = pat ? Math.max(1, Math.round(num(pat.count, scope, "число"))) : 1;
    const wrapper = new THREE.Group();
    wrapper.name = cname;
    wrapper.userData.explode = child.explode ? (ev(child.explode, scope) as number[]) : [0, 0, 0];
    for (let i = 0; i < count; i++) {
      const inst = node.group.clone(true);
      inst.position.set(at[0], at[1], at[2]);
      inst.rotation.set((rot[0] * Math.PI) / 180, (rot[1] * Math.PI) / 180, (rot[2] * Math.PI) / 180, "XYZ");
      let holder: THREE.Object3D = inst;
      if (pat?.type === "linear") {
        const st = ev(pat.step, scope) as number[];
        inst.position.add(new THREE.Vector3(st[0] * i, st[1] * i, st[2] * i));
      } else if (pat) {
        const start = pat.start !== undefined ? num(pat.start, scope) : 0;
        const step = pat.step !== undefined ? num(pat.step, scope) : 360 / count;
        const axis = pat.axis === "x" ? new THREE.Vector3(1, 0, 0) : pat.axis === "y" ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
        const pivot = new THREE.Group();
        pivot.name = `${cname}_${i + 1}`;
        pivot.rotateOnAxis(axis, ((start + step * i) * Math.PI) / 180);
        pivot.add(inst);
        holder = pivot;
      }
      wrapper.add(holder);
    }
    group.add(wrapper);
    for (const r of node.bom) bom.push({ ...r, qty: r.qty * count });
  }
  return { group, bom: aggregate(bom) };
}

function buildPartNode(def: any, args: Record<string, any>, ctx: Ctx): Node {
  const params = resolveParams(def, args, ctx.catalog);
  const scope = buildScope(def, params, ctx.catalog);
  return buildBody(def, scope, ctx, def.title ?? def.id);
}

// ───────────────────────── Публичный API ─────────────────────────

export function describeParams(def: any, params: Record<string, any>, scope: Scope, catalog: Catalog): ParamDesc[] {
  return (def.params ?? []).map((p: any) => {
    const d: ParamDesc = {
      id: p.id,
      label: p.label ?? p.id,
      type: p.type,
      options: p.type === "number" ? [] : optionList(def, p, catalog),
      min: p.min,
      max: p.max,
      step: p.step,
      value: params[p.id],
      unit: p.unit,
    };
    try {
      if (p.stdMin !== undefined) d.stdMin = num(p.stdMin, scope);
      if (p.stdMax !== undefined) d.stdMax = num(p.stdMax, scope);
    } catch {
      /* ignore */
    }
    if (p.series) d.series = p.series;
    return d;
  });
}

export function buildPart(def: any, userParams: Record<string, any>, catalog: Catalog): BuildResult {
  const ctx: Ctx = { catalog, cache: new Map(), forceMat: null, warnings: [], triangles: 0 };
  const params = resolveParams(def, userParams, catalog);
  const scope = buildScope(def, params, catalog);
  const node = buildBody(def, scope, ctx, def.title ?? def.id);

  const warnings: string[] = [];
  for (const c of def.checks ?? []) {
    try {
      if (ev(c.if, scope)) warnings.push(fmt(c.msg, scope));
    } catch {
      /* ignore */
    }
  }
  const paramDescs = describeParams(def, params, scope, catalog);
  for (const p of paramDescs) {
    if (p.type === "number" && p.stdMin !== undefined && p.stdMax !== undefined) {
      const v = Number(p.value);
      if (v < p.stdMin || v > p.stdMax) warnings.push(`${p.label}: ${fmtNum(v)} вне стандартного диапазона ${fmtNum(p.stdMin)}…${fmtNum(p.stdMax)}`);
      if (p.series && !p.series.includes(v)) warnings.push(`${p.label}: ${fmtNum(v)} не входит в предпочтительный ряд`);
    }
  }
  const dims = (def.show ?? []).map((s: any) => {
    const o = typeof s === "string" ? { id: s } : s;
    let v: any = "—";
    try {
      v = o.expr ? ev(o.expr, scope) : scope[o.id];
    } catch {
      /* ignore */
    }
    return {
      id: o.id,
      label: o.label ?? o.id,
      value: typeof v === "number" ? fmtNum(v, 3) : String(v),
      unit: o.unit ?? (typeof v === "number" ? "мм" : ""),
    };
  });
  const mass = node.bom.reduce((s, r) => s + r.mass * r.qty, 0);
  const volume = node.bom.reduce((s, r) => s + r.volume * r.qty, 0);
  const designation = def.designation ? fmt(def.designation, scope) : def.title ?? def.id;
  return {
    group: node.group,
    bom: node.bom,
    mass,
    volume,
    params,
    paramDescs,
    dims,
    designation,
    warnings: [...ctx.warnings, ...warnings],
    triangles: ctx.triangles,
  };
}
