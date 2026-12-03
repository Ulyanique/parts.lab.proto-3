import { ev } from "../../expr";
import type { ProfileItem, Scope } from "../../types";
import type { Profile } from "../types";
import { pushArc } from "./arcs";
import { isProfilePoint, pushPoint } from "./points";

/**
 * Вычисляет профиль тела вращения из описания каталога: точки, группы точек
 * с условием `if` и дуги.
 */
export function evalProfile(items: ProfileItem[], scope: Scope): Profile {
  const profile: Profile = { pts: [], fil: [] };
  const push = (it: ProfileItem) => {
    if (isProfilePoint(it)) {
      pushPoint(it, scope, profile);
      return;
    }
    if ("if" in it && it.if !== undefined && !ev(it.if, scope)) return;
    if ("pts" in it && it.pts) it.pts.forEach(push);
    else if ("arc" in it && it.arc) pushArc(it.arc, scope, profile);
  };
  items.forEach(push);
  return profile;
}
