import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Evita que un fallo de la interfaz deje la pantalla en blanco. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[LifeOS] Error de interfaz:', error, info);
  }

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-line/80 bg-card/95 p-7 text-center shadow-pop">
          <img src="/icons/icon-192.png" alt="" className="mx-auto size-12 rounded-xl" />
          <h1 className="mt-4 text-lg font-semibold text-fg">Algo ha fallado en la interfaz</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">Tus datos están a salvo en el ordenador. Recarga la página para continuar.</p>
          <pre className="mt-3 max-h-32 overflow-auto whitespace-pre-wrap rounded-lg bg-elevated p-2 text-left text-[11px] text-muted">{String(this.state.error.message)}</pre>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl px-4 py-2 text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: 'rgb(var(--c-primary))', color: 'rgb(var(--c-bg))' }}
            >
              Recargar
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = '/';
              }}
              className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-fg transition-colors hover:bg-elevated"
            >
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
