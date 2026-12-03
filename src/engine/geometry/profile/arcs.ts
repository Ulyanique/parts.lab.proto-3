import { ev, num } from "../../expr";
import type { ProfileArc, Scope } from "../../types";
import type { Profile } from "../types";

const DEG = Math.PI / 180;

/** Добавляет дугу окружности: центр c, радиус r, углы a0…a1 в градусах. */
export function pushArc(a: ProfileArc["arc"], scope: Scope, profile: Profile): void {
  const c = ev(a.c, scope) as number[];
  const r = num(a.r, scope, "радиус дуги");
  const a0 = num(a.a0, scope) * DEG;
  const a1 = num(a.a1, scope) * DEG;
  const n = Math.max(2, Math.round(a.n !== undefined ? num(a.n, scope) : Math.abs(a1 - a0) / (Math.PI / 24)));
  for (let i = 0; i <= n; i++) {
    const t = a0 + ((a1 - a0) * i) / n;
    profile.pts.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]);
    profile.fil.push(0);
  }
}
