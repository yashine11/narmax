import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Unhandled application error:', error, errorInfo);
    const msg = String(error?.message || error || '');
    const isChunkError =
      /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
        msg
      );
    if (isChunkError) {
      try {
        const lastRetry = Number(window.sessionStorage.getItem('narmax:chunk_retry') || 0);
        if (Date.now() - lastRetry > 30000) {
          window.sessionStorage.setItem('narmax:chunk_retry', String(Date.now()));
          window.location.reload();
        }
      } catch {
        // Ignore storage errors on restricted TVs
      }
    }
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      const rawMsg = String(this.state.error?.message || '').trim();
      return (
        <div
          className="flex min-h-screen items-center justify-center bg-black px-4 py-16 text-white"
          style={{ backgroundColor: '#000000', color: '#ffffff' }}
        >
          <div
            className="relative mx-auto max-w-lg rounded-3xl border border-white/15 bg-zinc-950 p-8 text-center shadow-2xl sm:p-10"
            style={{ backgroundColor: '#09090b', color: '#ffffff' }}
          >
            <p className="text-xs font-black uppercase tracking-[0.25em] text-[#e50914]" style={{ color: '#e50914' }}>
              Error Encountered
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl" style={{ color: '#ffffff' }}>
              Something went wrong
            </h1>
            <p className="mt-4 text-sm text-zinc-300" style={{ color: '#d4d4d8' }}>
              An unexpected issue occurred while rendering this page. You can reload or return to the home screen.
            </p>
            {rawMsg && (
              <p className="mt-3 rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-xs font-mono text-zinc-400 break-words">
                {rawMsg}
              </p>
            )}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="rounded-full bg-[#56cfe1] px-6 py-2.5 text-sm font-black text-black"
                style={{ backgroundColor: '#56cfe1', color: '#000000', marginRight: '8px' }}
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-bold text-white"
                style={{ backgroundColor: 'rgba(255,255,255,0.1)', color: '#ffffff' }}
              >
                Return to Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
