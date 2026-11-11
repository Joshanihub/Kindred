'use client';

import React, { ReactNode, Component, ErrorInfo } from 'react';
import { TranslatedText } from '@/components/translated-text'

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Never expose error details in production
    if (process.env.NODE_ENV === 'development') {
      console.error('[ErrorBoundary] Error caught:', error, errorInfo);
    } else {
      // In production, just log that an error occurred without details
      console.error('[ErrorBoundary] Application error occurred');
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-card rounded-lg border border-border p-6">
              <h1 className="text-2xl font-bold text-destructive mb-4"><TranslatedText messageKey="errors.something_wrong" /></h1>
              <p className="text-foreground mb-4"><TranslatedText messageKey="ui_text.text_f52685672ee9" /></p>
              {process.env.NODE_ENV === 'development' && (
                <details className="mt-4 p-4 bg-muted rounded text-sm text-foreground">
                  <summary className="cursor-pointer font-mono mb-2"><TranslatedText messageKey="ui_text.text_20be860f7d18" /></summary>
                  <pre className="overflow-auto text-xs">
                    {this.state.error?.toString()}
                  </pre>
                </details>
              )}
              <button
                onClick={() => window.location.reload()}
                className="w-full mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
              ><TranslatedText messageKey="ui_text.text_4651e8449436" /></button>
            </div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
