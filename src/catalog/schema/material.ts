import { z } from "zod";
import { UVMode } from "./primitives";

/** Материал: плотность для расчёта массы и параметры отображения. */
export const Material = z.looseObject({
  name: z.string().optional(),
  density: z.number().positive().optional(),
  color: z.string().optional(),
  metalness: z.number().optional(),
  roughness: z.number().optional(),
  clearcoat: z.number().optional(),
  clearcoatRoughness: z.number().optional(),
  tex: z.enum(["turned", "iso", "none"]).optional(),
  bump: z.number().optional(),
  uv: UVMode.optional(),
});
