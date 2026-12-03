import type jsep from "jsep";
import type { Scope } from "../types";
import { ExprError } from "./errors";

// Доступ к свойствам разрешён только по белому списку и только у примитивов,
// массивов и объекта Math. Путь к глобальному окружению закрыт.
const BLOCKED = new Set([
  "constructor",
  "prototype",
  "__proto__",
  "globalThis",
  "window",
  "self",
  "document",
  "Function",
  "eval",
]);

const STRING_MEMBERS = new Set([
  "length",
  "replace",
  "replaceAll",
  "toUpperCase",
  "toLowerCase",
  "trim",
  "slice",
  "substring",
  "padStart",
  "padEnd",
  "split",
  "includes",
  "startsWith",
  "endsWith",
]);
const ARRAY_MEMBERS = new Set(["length", "join", "includes", "indexOf", "slice"]);
const NUMBER_MEMBERS = new Set(["toFixed", "toString"]);

export interface MemberRef {
  target: any;
  key: string;
}

type Evaluate = (node: jsep.Expression, scope: Scope) => any;

function memberKey(node: jsep.MemberExpression, scope: Scope, evaluate: Evaluate): string {
  if (!node.computed) return (node.property as jsep.Identifier).name;
  const k = evaluate(node.property, scope);
  if (typeof k !== "number" || !Number.isInteger(k) || k < 0) {
    throw new ExprError("Индекс должен быть целым неотрицательным числом");
  }
  return String(k);
}

function allowed(target: any, key: string): boolean {
  if (target === Math) return true;
  if (typeof target === "string") return STRING_MEMBERS.has(key);
  if (Array.isArray(target)) return ARRAY_MEMBERS.has(key);
  if (typeof target === "number") return NUMBER_MEMBERS.has(key);
  return false;
}

export function resolveMember(node: jsep.MemberExpression, scope: Scope, evaluate: Evaluate): MemberRef {
  const target = evaluate(node.object, scope);
  const key = memberKey(node, scope, evaluate);
  if (BLOCKED.has(key)) throw new ExprError(`Доступ к «${key}» запрещён`);
  if (!allowed(target, key)) throw new ExprError(`Недопустимое свойство «${key}» у значения типа ${typeof target}`);
  return { target, key };
}
