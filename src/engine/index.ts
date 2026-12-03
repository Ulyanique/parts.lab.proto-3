// Публичный API движка. Внутренние модули импортируются только внутри слоя и в тестах.
export { meshBuffers } from "./assembly";
export { buildPart } from "./build";
export { BuildError, errorMessage } from "./errors";
export { ev, fmtNum, num } from "./expr";
export { auditMesh, createManifoldKernel } from "./geometry";
export type { BooleanKernel, BooleanMode, MeshAudit } from "./geometry";
export { describeParams, getRows, resolveParams } from "./params";
export { buildScope } from "./scope";
export type {
  ArraySpec,
  BodyDef,
  BomRow,
  BuildDeps,
  BuildResult,
  Catalog,
  CheckDef,
  ChildSpec,
  ClipDef,
  DimRow,
  Expr,
  ExprList,
  MaterialDef,
  MeshData,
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
  UVMode,
  Vec3,
} from "./types";
