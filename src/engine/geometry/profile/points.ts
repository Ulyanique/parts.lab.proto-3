import { num } from "../../expr";
import type { ProfilePoint, Scope } from "../../types";
import type { Profile } from "../types";

/** Добавляет точку профиля [r, z, радиус скругления?] с вычислением выражений. */
export function pushPoint(it: ProfilePoint, scope: Scope, profile: Profile): void {
  profile.pts.push([num(it[0], scope, "r"), num(it[1], scope, "z")]);
  profile.fil.push(it[2] === undefined ? 0 : num(it[2], scope, "радиус скругления"));
}

export function isProfilePoint(it: unknown): it is ProfilePoint {
  return Array.isArray(it);
}
