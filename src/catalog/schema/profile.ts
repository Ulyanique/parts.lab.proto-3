import { z } from "zod";
import type { ProfileItem as ProfileItemType } from "@/engine";
import { Expr, ExprList } from "./primitives";

const ProfilePoint = z.union([z.tuple([Expr, Expr]), z.tuple([Expr, Expr, Expr])]);
const ProfileGroup = z.looseObject({ if: Expr.optional(), pts: z.array(z.lazy(() => ProfileItem)) });
const ProfileArc = z.looseObject({
  arc: z.looseObject({ c: ExprList, r: Expr, a0: Expr, a1: Expr, n: Expr.optional() }),
});

/** Элемент профиля тела вращения: точка [r, z, скругление?], группа точек или дуга. */
export const ProfileItem: z.ZodType<ProfileItemType, unknown> = z.lazy(() => z.union([ProfilePoint, ProfileGroup, ProfileArc]));
