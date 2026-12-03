import * as THREE from "three";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Brush, Evaluator, SUBTRACTION, ADDITION, INTERSECTION } from "three-bvh-csg";

export type V2 = [number, number];

// ───────────────────────── Профиль (r, z) ─────────────────────────

export function applyFillets(pts: V2[], fil: number[], closed: boolean): V2[] {
  const n = pts.length;
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const f = fil[i];
    const isEnd = !closed && (i === 0 || i === n - 1);
    if (!f || f <= 0 || isEnd) {
      out.push(pts[i]);
      continue;
    }
    const A = pts[(i - 1 + n) % n];
    const B = pts[i];
    const C = pts[(i + 1) % n];
    let ux = A[0] - B[0],
      uy = A[1] - B[1],
      vx = C[0] - B[0],
      vy = C[1] - B[1];
    const lu = Math.hypot(ux, uy),
      lv = Math.hypot(vx, vy);
    if (lu < 1e-9 || lv < 1e-9) {
      out.push(B);
      continue;
    }
    ux /= lu;
    uy /= lu;
    vx /= lv;
    vy /= lv;
    const th = Math.acos(Math.min(1, Math.max(-1, ux * vx + uy * vy)));
    if (th > Math.PI - 1e-3 || th < 1e-3) {
      out.push(B);
      continue;
    }
    let t = f / Math.tan(th / 2);
    const tmax = 0.5 * Math.min(lu, lv);
    let ff = f;
    if (t > tmax) {
      t = tmax;
      ff = t * Math.tan(th / 2);
    }
    const T1: V2 = [B[0] + ux * t, B[1] + uy * t];
    const T2: V2 = [B[0] + vx * t, B[1] + vy * t];
    let bx = ux + vx,
      by = uy + vy;
    const bl = Math.hypot(bx, by);
    bx /= bl;
    by /= bl;
    const d = ff / Math.sin(th / 2);
    const O: V2 = [B[0] + bx * d, B[1] + by * d];
    const a1 = Math.atan2(T1[1] - O[1], T1[0] - O[0]);
    const a2 = Math.atan2(T2[1] - O[1], T2[0] - O[0]);
    let delta = a2 - a1;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    const steps = Math.max(2, Math.ceil(Math.abs(delta) / (Math.PI / 10)));
    for (let s = 0; s <= steps; s++) {
      const a = a1 + (delta * s) / steps;
      out.push([O[0] + ff * Math.cos(a), O[1] + ff * Math.sin(a)]);
    }
  }
  return out;
}

// ───────────────────────── Сборка индексированной геометрии ─────────────────────────

function triArea2(p: ArrayLike<number>, a: number, b: number, c: number): number {
  const ax = p[a * 3],
    ay = p[a * 3 + 1],
    az = p[a * 3 + 2];
  const ux = p[b * 3] - ax,
    uy = p[b * 3 + 1] - ay,
    uz = p[b * 3 + 2] - az;
  const vx = p[c * 3] - ax,
    vy = p[c * 3 + 1] - ay,
    vz = p[c * 3 + 2] - az;
  const cx = uy * vz - uz * vy,
    cy = uz * vx - ux * vz,
    cz = ux * vy - uy * vx;
  return Math.sqrt(cx * cx + cy * cy + cz * cz);
}

export function signedVolume(g: THREE.BufferGeometry): number {
  const p = g.getAttribute("position").array as ArrayLike<number>;
  const idx = g.index ? (g.index.array as ArrayLike<number>) : null;
  const nt = idx ? idx.length / 3 : p.length / 9;
  let v = 0;
  for (let t = 0; t < nt; t++) {
    const a = idx ? idx[t * 3] : t * 3;
    const b = idx ? idx[t * 3 + 1] : t * 3 + 1;
    const c = idx ? idx[t * 3 + 2] : t * 3 + 2;
    const ax = p[a * 3],
      ay = p[a * 3 + 1],
      az = p[a * 3 + 2];
    const bx = p[b * 3],
      by = p[b * 3 + 1],
      bz = p[b * 3 + 2];
    const cx = p[c * 3],
      cy = p[c * 3 + 1],
      cz = p[c * 3 + 2];
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
}

/** Сварка вершин, удаление вырожденных треугольников, ориентация наружу. */
export function rawFromIndexed(pos: ArrayLike<number>, index: number[]): THREE.BufferGeometry {
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(Array.from(pos), 3));
  g.setIndex(index);
  g = mergeVertices(g, 1e-4);
  return cleanRaw(g);
}

export function cleanRaw(g0: THREE.BufferGeometry): THREE.BufferGeometry {
  let g = g0;
  for (const name of Object.keys(g.attributes)) if (name !== "position") g.deleteAttribute(name);
  if (!g.index) g = mergeVertices(g, 1e-4);
  const p = g.getAttribute("position").array as ArrayLike<number>;
  const idx = g.index!.array as ArrayLike<number>;
  const out: number[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t],
      b = idx[t + 1],
      c = idx[t + 2];
    if (a === b || b === c || a === c) continue;
    if (triArea2(p, a, b, c) < 1e-7) continue;
    out.push(a, b, c);
  }
  g.setIndex(out);
  if (signedVolume(g) < 0) {
    for (let i = 0; i < out.length; i += 3) {
      const tmp = out[i + 1];
      out[i + 1] = out[i + 2];
      out[i + 2] = tmp;
    }
    g.setIndex(out);
  }
  return g;
}

// ───────────────────────── Тело вращения ─────────────────────────

export interface ClipSpec {
  sides: number; // число граней правильного многоугольника
  af: number; // размер «под ключ»
  rot: number; // поворот, рад
  perSide: number; // дискретизация грани
}

export function revolveGeometry(
  pts: V2[],
  closed: boolean,
  nTheta: number,
  clip?: ClipSpec
): THREE.BufferGeometry {
  const thetas: number[] = [];
  const Rs: number[] = [];
  if (clip) {
    const N = clip.sides;
    const a = clip.af / 2;
    const half = Math.PI / N;
    const xm = a * Math.tan(half);
    for (let s = 0; s < N; s++) {
      const psi = clip.rot + (2 * Math.PI * s) / N;
      for (let t = 0; t < clip.perSide; t++) {
        const x = -xm + (2 * xm * t) / clip.perSide;
        const phi = Math.atan(x / a);
        thetas.push(psi + phi);
        Rs.push(a / Math.cos(phi));
      }
    }
  } else {
    for (let i = 0; i < nTheta; i++) {
      thetas.push((2 * Math.PI * i) / nTheta);
      Rs.push(Infinity);
    }
  }
  const cols = thetas.length;
  const n = pts.length;
  const rows = clip ? (closed ? 2 * n : 2 * n - 1) : n;
  const pos = new Float32Array(cols * rows * 3);
  for (let c = 0; c < cols; c++) {
    const R = Rs[c];
    const co = Math.cos(thetas[c]),
      si = Math.sin(thetas[c]);
    let rowPts: V2[];
    if (!clip) rowPts = pts;
    else {
      rowPts = [];
      let prev: V2 | null = null;
      const inside = (p: V2) => p[0] <= R + 1e-9;
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const q: V2 = inside(p) ? p : prev ?? [R, p[1]];
        rowPts.push(q);
        prev = q;
        if (i + 1 < n || closed) {
          const pj = pts[(i + 1) % n];
          if (inside(p) !== inside(pj)) {
            const t = (R - p[0]) / (pj[0] - p[0]);
            const X: V2 = [R, p[1] + t * (pj[1] - p[1])];
            rowPts.push(X);
            prev = X;
          } else rowPts.push(prev);
        }
      }
    }
    for (let k = 0; k < rows; k++) {
      const o = (c * rows + k) * 3;
      pos[o] = rowPts[k][0] * co;
      pos[o + 1] = rowPts[k][0] * si;
      pos[o + 2] = rowPts[k][1];
    }
  }
  const index: number[] = [];
  const kmax = closed ? rows : rows - 1;
  for (let c = 0; c < cols; c++) {
    const c2 = (c + 1) % cols;
    for (let k = 0; k < kmax; k++) {
      const k2 = (k + 1) % rows;
      const A = c * rows + k,
        B = c2 * rows + k,
        C = c2 * rows + k2,
        D = c * rows + k2;
      index.push(A, B, C, A, C, D);
    }
  }
  return rawFromIndexed(pos, index);
}

// ───────────────────────── Винтовая резьба ─────────────────────────
// Резьба строится как единая винтовая поверхность: сетка (θ, k), где строки
// k привязаны к фазам профиля, а каждая колонка смещена на P·θ/2π.
// Это даёт точное воспроизведение профиля витка (ISO 68-1) без «ступенек».

export function threadGeometry(opts: {
  profile: V2[]; // [фаза (0..P), радиус]
  pitch: number;
  z0: number;
  z1: number;
  nTheta: number;
  left?: boolean;
}): THREE.BufferGeometry {
  const { profile, pitch: P, z0, z1, nTheta: N } = opts;
  const m = profile.length;
  const zStart = z0 - P;
  const turns = Math.ceil((z1 - zStart) / P) + 1;
  const K = turns * m + 1;
  const rowZ = new Float64Array(K);
  const rowR = new Float64Array(K);
  for (let k = 0; k < K; k++) {
    rowZ[k] = zStart + Math.floor(k / m) * P + profile[k % m][0];
    rowR[k] = profile[k % m][1];
  }
  const pos: number[] = [];
  for (let j = 0; j < N; j++) {
    const th = (2 * Math.PI * j) / N;
    const co = Math.cos(th),
      si = Math.sin(th) * (opts.left ? -1 : 1);
    const off = (P * j) / N;
    for (let k = 0; k < K; k++) {
      pos.push(rowR[k] * co, rowR[k] * si, rowZ[k] + off);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < N; j++) {
    const nj = (j + 1) % N;
    const shift = j === N - 1 ? m : 0;
    for (let k = 0; k < K - 1; k++) {
      const k2 = k + shift;
      if (k2 + 1 > K - 1) continue;
      const A = j * K + k,
        B = nj * K + k2,
        C = nj * K + k2 + 1,
        D = j * K + k + 1;
      index.push(A, B, C, A, C, D);
    }
  }
  // торцевые крышки по граничным контурам
  const nv0 = pos.length / 3;
  const nxt = new Map<number, number>();
  const edges = new Set<number>();
  const key = (a: number, b: number) => a * nv0 + b;
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) edges.add(key(index[t + e], index[t + ((e + 1) % 3)]));
  }
  for (let t = 0; t < index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = index[t + e],
        b = index[t + ((e + 1) % 3)];
      if (!edges.has(key(b, a))) nxt.set(a, b);
    }
  }
  const seen = new Set<number>();
  for (const start of nxt.keys()) {
    if (seen.has(start)) continue;
    const loop: number[] = [];
    let a = start;
    while (!seen.has(a)) {
      seen.add(a);
      loop.push(a);
      const b = nxt.get(a);
      if (b === undefined) break;
      a = b;
    }
    let zs = 0;
    for (const v of loop) zs += pos[v * 3 + 2];
    zs /= loop.length;
    const c = pos.length / 3;
    pos.push(0, 0, zs);
    for (let i = 0; i < loop.length; i++) {
      const a2 = loop[i],
        b2 = loop[(i + 1) % loop.length];
      index.push(b2, a2, c);
    }
  }
  return rawFromIndexed(pos, index);
}

// ───────────────────────── Прочие примитивы ─────────────────────────

export function sphereGeometry(r: number, seg = 40): THREE.BufferGeometry {
  const pts: V2[] = [];
  const n = Math.max(12, Math.round(seg / 2));
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / n;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  pts[0][0] = 0;
  pts[n][0] = 0;
  return revolveGeometry(pts, false, seg);
}

export function boxGeometry(sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  return cleanRaw(mergeVertices(g, 1e-4));
}

export function extrudeGeometry(opts: {
  shape: "rect" | "stadium" | "poly";
  w: number;
  h: number;
  radius?: number;
  points?: V2[];
  depth: number;
  bevel: number;
}): THREE.BufferGeometry {
  const { w, h, depth, bevel } = opts;
  const s = new THREE.Shape();
  if (opts.shape === "stadium") {
    const r = h / 2;
    const L = w / 2 - r;
    s.moveTo(-L, -r);
    s.lineTo(L, -r);
    s.absarc(L, 0, r, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(-L, r);
    s.absarc(-L, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  } else if (opts.shape === "poly" && opts.points) {
    opts.points.forEach((p, i) => (i === 0 ? s.moveTo(p[0], p[1]) : s.lineTo(p[0], p[1])));
  } else {
    const r = Math.min(opts.radius ?? 0, w / 2, h / 2);
    const x = -w / 2,
      y = -h / 2;
    if (r <= 0) {
      s.moveTo(x, y);
      s.lineTo(x + w, y);
      s.lineTo(x + w, y + h);
      s.lineTo(x, y + h);
    } else {
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x + w, y + h - r);
      s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      s.lineTo(x + r, y + h);
      s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x, y + r);
      s.absarc(x + r, y + r, r, Math.PI, (3 * Math.PI) / 2, false);
    }
    s.closePath();
  }
  const bt = Math.min(bevel, depth / 2.5, Math.min(w, h) / 2.5);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: depth - 2 * bt,
    bevelEnabled: bt > 0,
    bevelThickness: bt,
    bevelSize: bt,
    bevelOffset: -bt,
    bevelSegments: bt > 0 ? 3 : 0,
    curveSegments: 28,
    steps: 1,
  });
  g.translate(0, 0, bt);
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g.clearGroups();
  return cleanRaw(mergeVertices(g, 1e-4));
}

// ───────────────────────── Булевы операции ─────────────────────────

const evaluator = new Evaluator();
evaluator.useGroups = false;
evaluator.attributes = ["position", "normal"];

function toBrush(g: THREE.BufferGeometry): Brush {
  const c = g.clone();
  c.computeVertexNormals();
  const b = new Brush(c);
  b.updateMatrixWorld(true);
  return b;
}

export function csgOp(
  mode: "subtract" | "intersect" | "union",
  a: THREE.BufferGeometry,
  bs: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const op = mode === "subtract" ? SUBTRACTION : mode === "intersect" ? INTERSECTION : ADDITION;
  let cur: Brush = toBrush(a);
  for (const b of bs) {
    cur = evaluator.evaluate(cur, toBrush(b), op) as Brush;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", cur.geometry.getAttribute("position").clone());
  if (cur.geometry.index) g.setIndex(cur.geometry.index.clone());
  return cleanRaw(g);
}

// ───────────────────────── Финализация для рендера ─────────────────────────

export type UVMode = "turned" | "iso";

export function finalizeGeometry(raw: THREE.BufferGeometry, creaseDeg = 28, uvMode: UVMode = "turned"): THREE.BufferGeometry {
  let g = raw.index ? raw.toNonIndexed() : raw.clone();
  g = toCreasedNormals(g, (creaseDeg * Math.PI) / 180);
  const p = g.getAttribute("position");
  const nrm = g.getAttribute("normal");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (uvMode === "turned") {
      const r = Math.hypot(x, y);
      const w = Math.abs(nrm.getZ(i));
      uv[i * 2] = Math.atan2(y, x) / (2 * Math.PI) + 0.5;
      uv[i * 2 + 1] = z * (1 - w) + r * w;
    } else {
      uv[i * 2] = x + 0.37 * z;
      uv[i * 2 + 1] = y - 0.53 * z;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g = mergeVertices(g, 1e-4);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
