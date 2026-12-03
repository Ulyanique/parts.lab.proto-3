export { errorMessage } from "../shared/errorMessage";

/** Ошибка построения модели: неверные данные каталога, параметры или геометрия. */
export class BuildError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BuildError";
  }
}
