import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  FilePlus,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';
import { CameraPerspective } from '../types/diary';

export function BottomDock() {
  const {
    sessionMode,
    isDiaryOpen,
    setIsDiaryOpen,
    pages,
    currentSpreadIndex,
    goToPrevSpread,
    goToNextSpread,
    createNewPage,
    settings,
    updateSettings,
    setActiveDrawer,
  } = useDiary();

  const [collapsed, setCollapsed] = useState(false);

  if (sessionMode === 'welcome') return null;

  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));
  const leftNum = currentSpreadIndex * 2 + 1;
  const rightNum = currentSpreadIndex * 2 + 2;

  const setPerspective = (perspective: CameraPerspective) => {
    updateSettings((prev) => ({
      ...prev,
      environment: { ...prev.environment, cameraPerspective: perspective },
    }));
  };

  const toggleSound = () => {
    updateSettings((prev) => ({
      ...prev,
      sound: { ...prev.sound, masterMuted: !prev.sound.masterMuted },
    }));
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="pointer-events-auto mb-1 flex items-center gap-1 border border-[#c4a872]/20 bg-[#12100d]/92 px-3 py-1 text-[11px] text-[#b8a98e] transition-colors hover:text-[#f5ebd6]"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3 w-3" /> Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="h-3 w-3" /> Hide Controls
          </>
        )}
      </button>

      {!collapsed && (
        <div className="pointer-events-auto flex max-w-[94vw] flex-wrap items-center justify-center gap-2 border border-[#c4a872]/22 bg-[#110f0c]/94 px-3 py-2 text-xs text-[#dfd2b8] shadow-2xl">
          {/* Open / Close Diary */}
          <button
            type="button"
            onClick={() => setIsDiaryOpen(!isDiaryOpen)}
            className="flex items-center gap-1.5 border border-[#c4a872]/30 bg-[#1d1812] px-3 py-1.5 transition-colors hover:bg-[#2a2219] whitespace-nowrap shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#c4a872]" />
            {isDiaryOpen ? 'Close Diary' : 'Open Diary'}
          </button>

          {/* Page Navigation */}
          <div className="flex items-center gap-1 border-l border-[#c4a872]/15 pl-2">
            <button
              type="button"
              disabled={!isDiaryOpen || currentSpreadIndex <= 0}
              onClick={goToPrevSpread}
              aria-label="Previous spread"
              className="p-1.5 text-[#c4a872] transition-colors hover:bg-[#1e1913] disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-1.5 text-[11px] tabular-nums text-[#b9aa8f] whitespace-nowrap">
              {leftNum}–{rightNum} / {pages.length}
            </span>
            <button
              type="button"
              disabled={!isDiaryOpen || currentSpreadIndex >= totalSpreads - 1}
              onClick={goToNextSpread}
              aria-label="Next spread"
              className="p-1.5 text-[#c4a872] transition-colors hover:bg-[#1e1913] disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!isDiaryOpen}
              onClick={createNewPage}
              title="Create new blank page"
              className="flex items-center gap-1 px-2 py-1.5 text-[11px] text-[#cbb994] transition-colors hover:bg-[#1e1913] disabled:opacity-35 whitespace-nowrap"
            >
              <FilePlus className="h-3.5 w-3.5" />
              New Page
            </button>
          </div>

          {/* Camera Perspectives */}
          {!settings.environment.fallback2D && (
            <div className="hidden sm:flex items-center gap-1 border-l border-[#c4a872]/15 pl-2">
              <Eye className="mr-1 h-3.5 w-3.5 text-[#9a8b70]" />
              {(['writing', 'closeup', 'full', 'inspect'] as CameraPerspective[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPerspective(p)}
                  className={`px-2 py-1 text-[11px] capitalize transition-colors whitespace-nowrap ${
                    settings.environment.cameraPerspective === p
                      ? 'bg-[#2a2216] text-[#f5ebd6] border border-[#c4a872]/40'
                      : 'text-[#9d8f75] hover:text-[#efe5d0]'
                  }`}
                >
                  {p === 'closeup' ? 'Close-Up' : p === 'inspect' ? 'Inspect 360°' : p}
                </button>
              ))}
            </div>
          )}

          {/* Mobile quick drawers & Audio */}
          <div className="flex items-center gap-1 border-l border-[#c4a872]/15 pl-2">
            <button
              type="button"
              onClick={() => setActiveDrawer('house')}
              className="md:hidden px-2 py-1.5 text-[11px] text-[#cbb994] hover:bg-[#1e1913] whitespace-nowrap"
            >
              House
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('archive')}
              className="md:hidden px-2 py-1.5 text-[11px] text-[#cbb994] hover:bg-[#1e1913] whitespace-nowrap"
            >
              Archive
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('memory')}
              className="md:hidden px-2 py-1.5 text-[11px] text-[#cbb994] hover:bg-[#1e1913] whitespace-nowrap"
            >
              Memory
            </button>
            <button
              type="button"
              onClick={() => setActiveDrawer('customize')}
              className="md:hidden flex items-center gap-1 px-2 py-1.5 text-[11px] text-[#cbb994] hover:bg-[#1e1913] whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Customise
            </button>
            <button
              type="button"
              onClick={() =>
                updateSettings((prev) => ({
                  ...prev,
                  environment: { ...prev.environment, fallback2D: !prev.environment.fallback2D },
                }))
              }
              className="md:hidden px-2 py-1.5 text-[11px] text-[#cbb994] hover:bg-[#1e1913] whitespace-nowrap"
            >
              {settings.environment.fallback2D ? '3D' : '2D'}
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={settings.sound.masterMuted ? 'Enable audio' : 'Mute audio'}
              className="flex items-center gap-1 px-2 py-1.5 text-[11px] text-[#cbb994] transition-colors hover:bg-[#1e1913] whitespace-nowrap"
            >
              {settings.sound.masterMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-[#8a7d66]" />
                  <span>Sound Off</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#d9bc82]" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
