/**
 * Цикл отрисовки по требованию: кадр рисуется только после запроса.
 * Постоянный рендер не нужен — сцена статична, пока пользователь не взаимодействует.
 */
export class RenderLoop {
  private raf = 0;
  private pending = false;
  private stopped = false;

  constructor(private readonly render: () => void) {}

  /** Запланировать кадр, если он ещё не запланирован. */
  request(): void {
    if (this.pending || this.stopped) return;
    this.pending = true;
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
  }

  private tick = (): void => {
    this.pending = false;
    if (this.stopped) return;
    this.render();
  };
}
