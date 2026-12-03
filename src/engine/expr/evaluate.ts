import type jsep from "jsep";
import type { Scope } from "../types";
import { ExprError } from "./errors";
import { resolveMember } from "./members";
import { BINARY, SHORT_CIRCUIT, UNARY } from "./operators";

/**
 * Безопасный вычислитель синтаксического дерева jsep.
 * Поддерживаются: литералы, переменные области видимости, арифметика, сравнения,
 * логические операторы, тернарный оператор, вызовы функций области видимости
 * и методов из белого списка. Всё остальное отклоняется.
 */
export function evaluate(node: jsep.Expression, scope: Scope): any {
  switch (node.type) {
    case "Literal":
      return (node as jsep.Literal).value;
    case "Identifier":
      return lookup(scope, (node as jsep.Identifier).name);
    case "UnaryExpression": {
      const u = node as jsep.UnaryExpression;
      const fn = UNARY[u.operator];
      if (!fn) throw new ExprError(`Недопустимый унарный оператор «${u.operator}»`);
      return fn(evaluate(u.argument, scope));
    }
    case "BinaryExpression":
      return binary(node as jsep.BinaryExpression, scope);
    case "ConditionalExpression": {
      const c = node as jsep.ConditionalExpression;
      return evaluate(c.test, scope) ? evaluate(c.consequent, scope) : evaluate(c.alternate, scope);
    }
    case "MemberExpression": {
      const m = resolveMember(node as jsep.MemberExpression, scope, evaluate);
      return m.target[m.key];
    }
    case "CallExpression":
      return call(node as jsep.CallExpression, scope);
    case "ArrayExpression":
      return (node as jsep.ArrayExpression).elements.map((el) => (el ? evaluate(el, scope) : null));
    default:
      throw new ExprError(`Недопустимая конструкция «${node.type}»`);
  }
}

// Имена, которые есть у любого объекта: их нельзя ни читать, ни вызывать.
const RESERVED = new Set(["constructor", "prototype", "__proto__"]);

function lookup(scope: Scope, name: string): any {
  if (RESERVED.has(name) || !Object.prototype.hasOwnProperty.call(scope, name)) {
    throw new ExprError(`Неизвестная переменная «${name}»`);
  }
  return scope[name];
}

function binary(node: jsep.BinaryExpression, scope: Scope): any {
  if (SHORT_CIRCUIT.has(node.operator)) {
    const left = evaluate(node.left, scope);
    if (node.operator === "&&") return left ? evaluate(node.right, scope) : left;
    if (node.operator === "||") return left ? left : evaluate(node.right, scope);
    return left ?? evaluate(node.right, scope);
  }
  const fn = BINARY[node.operator];
  if (!fn) throw new ExprError(`Недопустимый оператор «${node.operator}»`);
  return fn(evaluate(node.left, scope), evaluate(node.right, scope));
}

function call(node: jsep.CallExpression, scope: Scope): any {
  const args = node.arguments.map((a) => evaluate(a, scope));
  if (node.callee.type === "Identifier") {
    const name = (node.callee as jsep.Identifier).name;
    const fn = lookup(scope, name);
    if (typeof fn !== "function") throw new ExprError(`«${name}» не является функцией`);
    return fn(...args);
  }
  if (node.callee.type === "MemberExpression") {
    const m = resolveMember(node.callee as jsep.MemberExpression, scope, evaluate);
    const method = m.target[m.key];
    if (typeof method !== "function") throw new ExprError(`«${m.key}» не является методом`);
    return method.apply(m.target, args);
  }
  throw new ExprError("Недопустимый вызов");
}
