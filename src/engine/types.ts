import type { BooleanKernel } from "./geometry/boolean/types";
import type { SurfaceProcess, SurfaceRules } from "./geometry/surface";

// ───────────────────────── Выражения и таблицы ─────────────────────────

/** Значение каталога: число либо строка-выражение. */
export type Expr = number | string;
/** Выражение, результатом которого является массив (вектор). */
export type ExprList = Expr | Expr[];
export type Vec3 = [number, number, number];
export type Scope = Record<string, any>;
export type UVMode = "turned" | "iso";
export type AxisName = "x" | "y" | "z";
export type Row = Record<string, number | string>;

export interface OptionDef {
  value: string;
  label: string;
}

export interface ParamDef {
  id: string;
  label?: string;
  type: "select" | "number" | "material";
  options?: (string | OptionDef)[];
  from?: "rows";
  default?: any;
  min?: number;
  max?: number;
  step?: number;
  stdMin?: Expr;
  stdMax?: Expr;
  series?: number[];
  unit?: string;
}

export interface CheckDef {
  if: Expr;
  msg: string;
}

export type ShowItem = string | { id: string; expr?: Expr; label?: string; unit?: string };

// ───────────────────────── Профиль тела вращения ─────────────────────────

export type ProfilePoint = [Expr, Expr] | [Expr, Expr, Expr];
export interface ProfileGroup {
  if?: Expr;
  pts: ProfileItem[];
}
export interface ProfileArc {
  arc: { c: ExprList; r: Expr; a0: Expr; a1: Expr; n?: Expr };
}
export type ProfileItem = ProfilePoint | ProfileGroup | ProfileArc;

// ───────────────────────── Тела ─────────────────────────

export interface ClipDef {
  sides: Expr;
  af: Expr;
  rot?: Expr;
  n?: Expr;
}

export interface ArraySpec {
  type?: "linear" | "polar";
  count: Expr;
  step?: ExprList;
  start?: Expr;
  axis?: AxisName;
}

export interface SolidCommon {
  name?: string;
  if?: Expr;
  material?: string;
  /** Технологический процесс поверхности: один на всё тело или по классам граней. */
  surface?: SurfaceProcess | SurfaceRules;
  crease?: number;
  uv?: UVMode;
  pos?: ExprList;
  rot?: ExprList;
  array?: ArraySpec;
}

export interface RevolveSolid extends SolidCommon {
  op: "revolve";
  profile: ProfileItem[];
  closed?: boolean;
  seg?: Expr;
  clip?: ClipDef;
}
export interface ThreadSolid extends SolidCommon {
  op: "thread";
  profile: [Expr, Expr][];
  pitch: Expr;
  z0: Expr;
  z1: Expr;
  seg?: Expr;
  left?: boolean;
}
export interface SphereSolid extends SolidCommon {
  op: "sphere";
  r: Expr;
  seg?: number;
}
export interface BoxSolid extends SolidCommon {
  op: "box";
  size: Expr[];
}
export interface ExtrudeSolid extends SolidCommon {
  op: "extrude";
  shape?: "rect" | "stadium" | "poly";
  w: Expr;
  h: Expr;
  radius?: Expr;
  points?: Expr[];
  depth: Expr;
  bevel?: Expr;
}
export interface CsgSolid extends SolidCommon {
  op: "csg";
  mode?: "subtract" | "intersect" | "union";
  a: SolidSpec;
  b: SolidSpec | SolidSpec[];
}
export type SolidSpec = RevolveSolid | ThreadSolid | SphereSolid | BoxSolid | ExtrudeSolid | CsgSolid;

/** Описание узла сборки: собственные тела и вложенные компоненты. */
export interface BodyDef {
  solids?: SolidSpec[];
  children?: ChildSpec[];
}

export interface ChildSpec {
  name?: string;
  if?: Expr;
  material?: string;
  ref?: string;
  args?: Record<string, Expr>;
  at?: ExprList;
  rot?: ExprList;
  pattern?: ArraySpec;
  explode?: ExprList;
  solids?: SolidSpec[];
}

// ───────────────────────── Деталь и каталог ─────────────────────────

/** Связь детали со стандартом: основной, идентичный или близкий с отличиями. Общий формат parts.lab. */
export type StandardRel = "осн." | "=" | "≈";

/** Ссылка на стандарт в паспорте детали (формат кода — см. STANDARD.md, раздел о каталоге). */
export interface StandardRef {
  code: string;
  rel: StandardRel;
  note?: string;
}

/** Отметка о сверке таблиц детали с изданием стандарта. */
export interface CheckedInfo {
  date: string;
  source: string;
  manual?: string;
  ignore?: string[];
}

export interface PartDef {
  id: string;
  group?: string;
  title?: string;
  subtitle?: string;
  standards?: StandardRef[];
  checked?: CheckedInfo;
  notes?: string[];
  designation?: string;
  extends?: string;
  dropRows?: string[];
  table?: string;
  rowParam?: string;
  rows?: Record<string, Row>;
  params?: ParamDef[];
  vars?: Record<string, Expr>;
  checks?: CheckDef[];
  show?: ShowItem[];
  solids?: SolidSpec[];
  children?: ChildSpec[];
}

export interface MaterialDef {
  name?: string;
  density?: number;
  color?: string;
  metalness?: number;
  roughness?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  /** Иризация тонкой плёнки (жёлтая хроматная пассивация цинка). */
  iridescence?: number;
  iridescenceIOR?: number;
  /** Толщина плёнки, нм: [мин., макс.]. */
  iridescenceThickness?: [number, number];
  /** Микрорельеф самого материала или покрытия (формат proto-2). */
  micro?: MicroDef;
  /**
   * Насколько покрытие скрывает следы обработки основы: 0 — полностью видны (оксидирование,
   * пассивированная нержавейка), 1 — скрыты (горячее цинкование, формованный полимер).
   */
  cover?: number;
  uv?: UVMode;
}

/** Микрорельеф материала: частоты в 1/мм, высота в мм, вариации — доли шероховатости. */
export interface MicroDef {
  /** Частота зерна. */
  scale: number;
  /** Высота зерна. */
  bump: number;
  /** Вариация шероховатости от зерна. */
  rough: number;
  /** Частота пятен покрытия. */
  mottle: number;
  /** Вариация шероховатости от пятен. */
  mottleAmp: number;
  /** Вариация яркости от пятен (облачность цинка). */
  tint?: number;
}

export interface Catalog {
  materials: Record<string, MaterialDef>;
  tables: Record<string, Record<string, Row>>;
  parts: Record<string, PartDef>;
  groups: Record<string, string>;
}

// ───────────────────────── Результат построения ─────────────────────────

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
  options: OptionDef[];
  min?: number;
  max?: number;
  step?: number;
  value: any;
  stdMin?: number;
  stdMax?: number;
  series?: number[];
  unit?: string;
}

export interface DimRow {
  id: string;
  label: string;
  value: string;
  unit: string;
}

/** Сетка в виде простых массивов: готова к передаче между потоками и в рендер. */
export interface MeshData {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  /** Код технологического процесса поверхности по вершинам (`SURFACE_PROCESSES`, 0 — не задан). */
  surface: Uint8Array;
  index: Uint32Array;
}

/**
 * Узел сцены: дерево сеток и групп без зависимости от графической библиотеки.
 * `explode` — направление разнесения компонента, `material` — ключ материала сетки.
 */
export interface SceneNode {
  name: string;
  position: Vec3;
  quaternion: [number, number, number, number];
  explode: Vec3;
  material: string | null;
  mesh: MeshData | null;
  children: SceneNode[];
}

export interface BuildResult {
  scene: SceneNode;
  bom: BomRow[];
  mass: number; // г
  volume: number; // мм³
  params: Record<string, any>;
  paramDescs: ParamDesc[];
  dims: DimRow[];
  designation: string;
  warnings: string[];
  triangles: number;
}

/** Внешние зависимости движка: булево ядро должно быть инициализировано до вызова buildPart. */
export interface BuildDeps {
  boolean: BooleanKernel;
}
