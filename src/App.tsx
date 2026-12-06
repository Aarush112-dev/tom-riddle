import { Component, type ErrorInfo, type ReactNode, useEffect } from 'react';
import { AccountDrawer } from './components/AccountDrawer';
import { ArchiveDrawer } from './components/ArchiveDrawer';
import { BottomDock } from './components/BottomDock';
import { CustomisationDrawer } from './components/CustomisationDrawer';
import { DiaryViewport3D } from './components/DiaryViewport3D';
import { Fallback2DDiary } from './components/Fallback2DDiary';
import { HouseSortingModal } from './components/HouseSortingModal';
import { KeeperBondBanner } from './components/KeeperBondBanner';
import { MemoryDrawer } from './components/MemoryDrawer';
import { TopBar } from './components/TopBar';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { DiaryProvider, useDiary } from './contexts/DiaryContext';

interface ErrorBoundaryState {
  error: Error | null;
}

class DiaryErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Diary application error:', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      let friendlyMessage = this.state.error.message || 'An unexpected interruption occurred.';
      try {
        const parsed = JSON.parse(friendlyMessage) as { error?: string };
        if (parsed?.error) {
          friendlyMessage = `Archive synchronisation error: ${parsed.error}`;
        }
      } catch {
        // Use plain message
      }

      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#0a0908] p-6 text-[#e7d9bf]">
          <div className="w-full max-w-md border border-[#c4a872]/35 bg-[#13100d] p-6 shadow-2xl">
            <h1 className="font-display text-2xl font-semibold text-[#f3e6cc]">
              The Pages Grew Still
            </h1>
            <p className="mt-3 text-xs leading-relaxed text-[#b9ab92]">{friendlyMessage}</p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                className="border border-[#c4a872]/55 bg-[#2a2115] px-4 py-2 text-xs font-medium text-[#f5ebd6] hover:bg-[#3a2e1d]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="border border-[#c4a872]/25 px-4 py-2 text-xs text-[#cbb891] hover:bg-[#1f1a14]"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DiaryWorkspace() {
  const { settings, setActiveDrawer } = useDiary();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && settings.hogwartsHouse !== 'Unsorted') {
        setActiveDrawer(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveDrawer, settings.hogwartsHouse]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a0908]">
      {settings.environment.fallback2D ? <Fallback2DDiary /> : <DiaryViewport3D />}

      <TopBar />
      <KeeperBondBanner />
      <BottomDock />
      <WelcomeOverlay />
      <ArchiveDrawer />
      <MemoryDrawer />
      <CustomisationDrawer />
      <AccountDrawer />
      <HouseSortingModal />
    </main>
  );
}

export default function App() {
  return (
    <DiaryErrorBoundary>
      <DiaryProvider>
        <DiaryWorkspace />
      </DiaryProvider>
    </DiaryErrorBoundary>
  );
}
