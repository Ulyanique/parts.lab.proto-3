import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  message: string | null;
}

/** Перехватывает ошибки отрисовки, чтобы вместо пустого экрана было понятное сообщение. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { message: null };

  static getDerivedStateFromError(error: unknown): State {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("Ошибка отрисовки:", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.message === null) return this.props.children;
    return (
      <div className="flex h-full items-center justify-center bg-bg p-8 text-ink">
        <div className="max-w-lg border border-red-500/50 bg-panel p-6">
          <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-red-400">Ошибка приложения</div>
          <div className="mt-2 font-mono text-[12px] leading-relaxed">{this.state.message}</div>
          <button
            className="mt-4 h-7 border border-line2 px-3 font-mono text-[10px] uppercase tracking-wider text-mute hover:border-hi hover:text-hi"
            onClick={() => window.location.reload()}
          >
            Перезагрузить
          </button>
        </div>
      </div>
    );
  }
}
