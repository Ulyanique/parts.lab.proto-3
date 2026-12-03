/** Текст ошибки из любого значения. Не зависит от слоёв приложения. */
export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
