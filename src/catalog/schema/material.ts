import { z } from "zod";
import { UVMode } from "./primitives";

/** Микрорельеф материала или покрытия (формат proto-2): частоты 1/мм, высота мм. */
const Micro = z.strictObject({
  scale: z.number().nonnegative(),
  bump: z.number().nonnegative().max(0.05),
  rough: z.number().nonnegative().max(0.5),
  mottle: z.number().nonnegative(),
  mottleAmp: z.number().nonnegative().max(0.5),
  tint: z.number().nonnegative().max(0.2).optional(),
});

/** Материал: плотность для расчёта массы и параметры отображения. */
export const Material = z.looseObject({
  name: z.string().optional(),
  density: z.number().positive().optional(),
  color: z.string().optional(),
  metalness: z.number().optional(),
  roughness: z.number().optional(),
  clearcoat: z.number().optional(),
  clearcoatRoughness: z.number().optional(),
  iridescence: z.number().min(0).max(1).optional(),
  iridescenceIOR: z.number().min(1).optional(),
  iridescenceThickness: z.tuple([z.number().nonnegative(), z.number().nonnegative()]).optional(),
  micro: Micro.optional(),
  cover: z.number().min(0).max(1).optional(),
  uv: UVMode.optional(),
});
