import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(err: unknown): State {
    const message = err instanceof Error ? err.message : String(err);
    return { hasError: true, message };
  }

  componentDidCatch(err: unknown, info: { componentStack: string }) {
    console.error('[ErrorBoundary] caught:', err, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div style={{
          padding: '32px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
          textAlign: 'center',
        }}>
          <div style={{ fontSize: 40 }}>⚠️</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#2C3E6B' }}>
            Что-то пошло не так
          </div>
          <div style={{ fontSize: 13, color: '#8A96A3' }}>
            Обновите страницу или вернитесь на главную.
          </div>
          <button
            className="btn-primary"
            style={{ marginTop: 8 }}
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.hash = '/';
            }}
          >
            На главную
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
