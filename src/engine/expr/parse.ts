import jsep from "jsep";
import { ExprError } from "./errors";

const MAX_CACHED = 2000;
const cache = new Map<string, jsep.Expression>();

/**
 * Разбор выражения в синтаксическое дерево (без исполнения кода).
 * Результаты кэшируются: каталог многократно вычисляет одни и те же формулы.
 */
export function parseExpression(source: string): jsep.Expression {
  const hit = cache.get(source);
  if (hit) return hit;
  let ast: jsep.Expression;
  try {
    ast = jsep(source);
  } catch {
    throw new ExprError(`Синтаксическая ошибка в выражении «${source}»`);
  }
  if (cache.size >= MAX_CACHED) cache.clear();
  cache.set(source, ast);
  return ast;
}
