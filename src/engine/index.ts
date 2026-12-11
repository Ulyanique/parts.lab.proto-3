// Публичный API движка. Внутренние модули импортируются только внутри слоя и в тестах.
export { CONTACT_SHARE, findInterference, intersectionVolume, meshBuffers, worldBodies } from "./assembly";
export type { Interference, WorldBody } from "./assembly";
export { buildPart } from "./build";
export { BuildError, errorMessage } from "./errors";
export { ev, fmtNum, num } from "./expr";
export { auditMesh, auditMeshData, countShells, createManifoldKernel, SURFACE_LABELS, SURFACE_PROCESSES, surfaceCode, surfaceProcess } from "./geometry";
export type { BooleanKernel, BooleanMode, MeshAudit, SurfaceProcess, SurfaceRules } from "./geometry";
export { describeParams, getRows, resolveParams, USER_MATERIAL_PREFIX } from "./params";
export { buildScope } from "./scope";
export type {
  ArraySpec,
  BodyDef,
  BomRow,
  BuildDeps,
  BuildResult,
  Catalog,
  CheckDef,
  CheckedInfo,
  ChildSpec,
  ClipDef,
  DimRow,
  Expr,
  ExprList,
  MaterialDef,
  MeshData,
  MicroDef,
  OptionDef,
  ParamDef,
  ParamDesc,
  PartDef,
  ProfileArc,
  ProfileGroup,
  ProfileItem,
  ProfilePoint,
  Row,
  SceneNode,
  Scope,
  ShowItem,
  SolidSpec,
  StandardRef,
  StandardRel,
  UVMode,
  Vec3,
} from "./types";
