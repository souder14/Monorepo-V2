'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface AuthErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface AuthErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class AuthErrorBoundary extends React.Component<
  AuthErrorBoundaryProps,
  AuthErrorBoundaryState
> {
  private errorHandler: ((event: ErrorEvent) => void) | null = null;
  private listenerAdded = false;

  constructor(props: AuthErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  componentDidMount() {
    // Setup global error handler once on mount
    if (!this.listenerAdded) {
      this.errorHandler = (event: ErrorEvent) => {
        if (
          event.message.includes('client.rpc') ||
          event.message.includes('get_current_user') ||
          event.message.includes('tenant')
        ) {
          this.setState({
            hasError: true,
            error: new Error(event.message),
          });
        }
      };
      window.addEventListener('error', this.errorHandler);
      this.listenerAdded = true;
    }
  }

  static getDerivedStateFromError(error: Error): Partial<AuthErrorBoundaryState> {
    // Check if it's an authentication-related error
    if (
      error.message.includes('client.rpc') ||
      error.message.includes('get_current_user') ||
      error.message.includes('tenant') ||
      error.message.includes('supabase') ||
      error.message.includes('auth')
    ) {
      return {
        hasError: true,
        error,
      };
    }
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    });

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('Auth Error Boundary caught an error:', error, errorInfo);
    }
  }

  componentWillUnmount() {
    if (this.errorHandler && this.listenerAdded) {
      window.removeEventListener('error', this.errorHandler);
      this.listenerAdded = false;
    }
  }

  handleRetry = () => {
    // Clear any potentially corrupted auth state
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ava-tenant-id');
      localStorage.removeItem('ava-tenant-slug');
      localStorage.removeItem('ava-user-role');
    }

    // Reload the page to reset state
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      // Return custom fallback UI
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50">
          <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
            <AlertTriangle className="mx-auto h-12 w-12 text-yellow-500 mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Authentication Issue
            </h2>
            <p className="text-gray-600 mb-4">
              {this.state.error?.message ||
                'There was a problem loading your authentication session.'}
            </p>
            {process.env.NODE_ENV === 'development' && this.state.errorInfo && (
              <details className="mb-4 text-left">
                <summary className="cursor-pointer text-sm text-gray-500">
                  Error Details
                </summary>
                <pre className="mt-2 text-xs bg-gray-100 p-2 rounded overflow-auto">
                  {this.state.error?.stack}
                </pre>
              </details>
            )}
            <button
              onClick={this.handleRetry}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh Page
            </button>
            <p className="mt-4 text-xs text-gray-500">
              If this problem persists, please contact support.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Functional wrapper for easier use
export function AuthErrorBoundaryWrapper(props: AuthErrorBoundaryProps) {
  return <AuthErrorBoundary {...props} />;
}