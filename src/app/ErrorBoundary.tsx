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
        <div className="max-w-lg border border-danger/60 bg-panel p-6">
          <div className="font-mono text-small uppercase tracking-label text-danger">Ошибка приложения</div>
          <div className="mt-2 font-mono text-body leading-relaxed">{this.state.message}</div>
          <button
            className="mt-4 h-field border border-line-strong px-3 font-mono text-label uppercase tracking-label text-ink-muted hover:border-ink-strong hover:text-ink-strong"
            onClick={() => window.location.reload()}
          >
            Перезагрузить
          </button>
        </div>
      </div>
    );
  }
}
