export { createManifoldKernel, csgGeometry } from "./boolean";
export type { BooleanKernel, BooleanMode } from "./boolean";
export { finalizeGeometry } from "./finalize/finalize";
export { applyFillets } from "./profile/fillets";
export { evalProfile } from "./profile/evaluate";
export { autoSeg } from "./profile/segments";
export { boxGeometry } from "./primitives/box";
export { extrudeGeometry } from "./primitives/extrude";
export { revolveGeometry } from "./primitives/revolve";
export { sphereGeometry } from "./primitives/sphere";
export { evenTheta, fitThreadResolution, THREAD_MIN_THETA, THREAD_TRIANGLE_BUDGET } from "./primitives/threadBudget";
export { threadChordFactor, threadLinearIntegral, threadSquareIntegral, threadVolume } from "./primitives/threadVolume";
export { threadGeometry, type ThreadOptions } from "./primitives/thread";
export { threadTurns } from "./primitives/threadGrid";
export { auditMesh, auditMeshData, type MeshAudit } from "./topology/audit";
export { countShells } from "./topology/shells";
export { cleanBooleanResult, cleanRaw, rawFromIndexed, WELD_TOLERANCE } from "./topology/clean";
export { signedVolume } from "./topology/volume";
export type { ClipSpec, Profile, V2 } from "./types";
export {
  assignSurface,
  copySurfaceTags,
  setSurfaceTags,
  SURFACE_LABELS,
  SURFACE_PROCESSES,
  surfaceCode,
  surfaceProcess,
  surfaceTags,
  type SurfaceProcess,
  type SurfaceRules,
} from "./surface";
