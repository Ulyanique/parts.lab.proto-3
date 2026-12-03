/** Ошибка разбора или вычисления выражения каталога. */
export class ExprError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExprError";
  }
}
