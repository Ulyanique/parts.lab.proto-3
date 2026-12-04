import { z } from "zod";
import { SURFACE_PROCESSES, type SolidSpec } from "@/engine";
import { ProfileItem } from "./profile";
import { ArraySpec, Clip, Expr, ExprList, UVMode } from "./primitives";

const Process = z.enum(SURFACE_PROCESSES);
const Surface = z.union([
  Process,
  z.strictObject({
    all: Process.optional(),
    end: Process.optional(),
    side: Process.optional(),
    chamfer: Process.optional(),
    clip: Process.optional(),
  }),
]);

const common = {
  name: z.string().optional(),
  if: Expr.optional(),
  material: z.string().optional(),
  surface: Surface.optional(),
  crease: z.number().optional(),
  uv: UVMode.optional(),
  pos: ExprList.optional(),
  rot: ExprList.optional(),
  array: ArraySpec.optional(),
};

const Revolve = z.looseObject({
  ...common,
  op: z.literal("revolve"),
  profile: z.array(ProfileItem),
  closed: z.boolean().optional(),
  seg: Expr.optional(),
  clip: Clip.optional(),
});
const Thread = z.looseObject({
  ...common,
  op: z.literal("thread"),
  profile: z.array(z.tuple([Expr, Expr])),
  pitch: Expr,
  z0: Expr,
  z1: Expr,
  seg: Expr.optional(),
  left: z.boolean().optional(),
});
const Sphere = z.looseObject({ ...common, op: z.literal("sphere"), r: Expr, seg: z.number().optional() });
const Box = z.looseObject({ ...common, op: z.literal("box"), size: z.array(Expr) });
const Extrude = z.looseObject({
  ...common,
  op: z.literal("extrude"),
  shape: z.enum(["rect", "stadium", "poly"]).optional(),
  w: Expr,
  h: Expr,
  radius: Expr.optional(),
  points: z.array(Expr).optional(),
  depth: Expr,
  bevel: Expr.optional(),
});
const solid = () => Solid;
const Csg = z.looseObject({
  ...common,
  op: z.literal("csg"),
  mode: z.enum(["subtract", "intersect", "union"]).optional(),
  a: z.lazy(solid),
  b: z.union([z.lazy(solid), z.array(z.lazy(solid))]),
});

/** Описание тела: операция и её параметры. */
export const Solid: z.ZodType<SolidSpec, unknown> = z.lazy(() =>
  z.discriminatedUnion("op", [Revolve, Thread, Sphere, Box, Extrude, Csg])
);
