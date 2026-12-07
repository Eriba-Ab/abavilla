import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ABA Villa ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0908] text-[#F7F3EA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#141210] border border-[#D4AF37]/25 p-8 text-center">
            <p className="font-display text-2xl tracking-[0.14em] text-[#D4AF37] mb-3">
              ABA VILLA
            </p>
            <h1 className="font-display text-3xl text-[#F7F3EA] mb-3">
              Unable to load menu right now
            </h1>
            <p className="text-sm text-[#A89F91] leading-relaxed mb-6">
              Something interrupted the connection. Please refresh to return to
              the ABA Villa menu.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#D4AF37] text-[#0A0908] text-sm font-semibold hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              Reload Menu
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
