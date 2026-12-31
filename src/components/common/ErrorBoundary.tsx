import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/components/common';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center ambient-background p-6">
        <Card className="mx-auto max-w-md text-center space-y-4" padding="lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-ink-950">
            Something went wrong
          </h1>
          <p className="text-sm text-text-secondary">
            This view encountered an unexpected error. Your clinic demo data resets cleanly on reload.
          </p>
          <p className="rounded-xl bg-bg-primary px-3 py-2 font-mono text-caption text-text-muted break-words">
            {this.state.errorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button variant="outline" onClick={this.handleGoHome}>
              Return Home
            </Button>
            <Button
              variant="primary"
              leftIcon={<RotateCcw className="h-4 w-4" />}
              onClick={this.handleReload}
            >
              Reload App
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
