import { useEffect, useState } from 'react';
import {
  Droplets,
  Eraser,
  Feather,
  Hand,
  Palette,
  Redo2,
  Send,
  Timer,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { INK_SWATCHES } from '../constants/presets';
import { useDiary } from '../contexts/DiaryContext';

export function WritingToolbar() {
  const {
    sessionMode,
    isDiaryOpen,
    writingTool,
    setWritingTool,
    hasPendingInk,
    canUndo,
    canRedo,
    undoStroke,
    redoStroke,
    clearCurrentPage,
    submitHandwrittenPage,
    autoOfferEnabled,
    setAutoOfferEnabled,
    isGenerating,
    generationPhase,
    settings,
    updateSettings,
    requestZoom,
  } = useDiary();

  const [openPopover, setOpenPopover] = useState<'color' | 'nib' | null>(null);

  // Global keyboard shortcuts for freehand workflow
  useEffect(() => {
    if (sessionMode === 'welcome' || !isDiaryOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void submitHandwrittenPage();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoStroke();
        else undoStroke();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redoStroke();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [sessionMode, isDiaryOpen, submitHandwrittenPage, undoStroke, redoStroke]);

  if (sessionMode === 'welcome' || !isDiaryOpen) return null;

  const hasStrokes = hasPendingInk;
  const { inkColor, strokeWidth, inkOpacity, ruledLines } = settings.writingPen;

  return (
    <div
      className="pointer-events-auto fixed bottom-24 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 border border-[#c4a872]/25 bg-[#120f0c]/95 p-1.5 shadow-2xl md:top-1/2 md:bottom-auto md:left-3 md:-translate-x-0 md:-translate-y-1/2 md:flex-col"
      aria-label="Handwriting Tools"
    >
      {/* Tools */}
      <button
        type="button"
        onClick={() => {
          setWritingTool('pen');
          setOpenPopover(null);
        }}
        title="Fountain Pen (Write on Parchment)"
        aria-label="Fountain Pen"
        className={`flex h-9 w-9 items-center justify-center border transition-colors ${
          writingTool === 'pen'
            ? 'border-[#c4a872]/70 bg-[#2a2115] text-[#f5ebd6]'
            : 'border-transparent text-[#9d8f75] hover:bg-[#1b1712] hover:text-[#e6d9be]'
        }`}
      >
        <Feather className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => {
          setWritingTool('eraser');
          setOpenPopover(null);
        }}
        title="Ink Eraser"
        aria-label="Eraser"
        className={`flex h-9 w-9 items-center justify-center border transition-colors ${
          writingTool === 'eraser'
            ? 'border-[#c4a872]/70 bg-[#2a2115] text-[#f5ebd6]'
            : 'border-transparent text-[#9d8f75] hover:bg-[#1b1712] hover:text-[#e6d9be]'
        }`}
      >
        <Eraser className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={() => {
          setWritingTool('pan');
          setOpenPopover(null);
        }}
        title="Rotate Camera & Turn Pages"
        aria-label="Inspect and Orbit"
        className={`flex h-9 w-9 items-center justify-center border transition-colors ${
          writingTool === 'pan'
            ? 'border-[#c4a872]/70 bg-[#2a2115] text-[#f5ebd6]'
            : 'border-transparent text-[#9d8f75] hover:bg-[#1b1712] hover:text-[#e6d9be]'
        }`}
      >
        <Hand className="h-4 w-4" />
      </button>

      <div className="mx-0.5 h-5 w-px bg-[#c4a872]/20 md:mx-0 md:my-0.5 md:h-px md:w-6" />

      {/* Ink Colour Popover Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'color' ? null : 'color'))}
          title="Ink Colour"
          aria-label="Ink Colour"
          className={`relative flex h-9 w-9 items-center justify-center border transition-colors ${
            openPopover === 'color'
              ? 'border-[#c4a872]/70 bg-[#2a2115] text-[#f5ebd6]'
              : 'border-transparent text-[#b8a88b] hover:bg-[#1b1712]'
          }`}
        >
          <Palette className="h-4 w-4" />
          <span
            className="absolute right-1.5 bottom-1.5 h-2 w-2 border border-white/40"
            style={{ backgroundColor: inkColor }}
          />
        </button>

        {openPopover === 'color' && (
          <div className="absolute bottom-11 left-1/2 z-30 w-44 -translate-x-1/2 border border-[#c4a872]/30 bg-[#13100d] p-3 shadow-2xl md:top-0 md:bottom-auto md:left-11 md:translate-x-0">
            <p className="mb-2 text-[11px] font-medium text-[#d6c7ae]">Ink Bottle</p>
            <div className="flex flex-wrap gap-2">
              {INK_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.name}
                  onClick={() => {
                    updateSettings((prev) => ({
                      ...prev,
                      writingPen: { ...prev.writingPen, inkColor: sw.hex },
                    }));
                    setOpenPopover(null);
                  }}
                  className={`h-6 w-6 border ${
                    inkColor === sw.hex
                      ? 'border-[#e6c98e] ring-1 ring-[#e6c98e]'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Nib Size, Opacity & Ruled Lines Popover */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenPopover((p) => (p === 'nib' ? null : 'nib'))}
          title="Pen Thickness & Ink Flow"
          aria-label="Pen Thickness and Opacity"
          className={`flex h-9 w-9 items-center justify-center border transition-colors ${
            openPopover === 'nib'
              ? 'border-[#c4a872]/70 bg-[#2a2115] text-[#f5ebd6]'
              : 'border-transparent text-[#b8a88b] hover:bg-[#1b1712]'
          }`}
        >
          <Droplets className="h-4 w-4" />
        </button>

        {openPopover === 'nib' && (
          <div className="absolute bottom-11 left-1/2 z-30 w-52 -translate-x-1/2 space-y-3 border border-[#c4a872]/30 bg-[#13100d] p-3 text-[11px] text-[#dfd2b8] shadow-2xl md:top-0 md:bottom-auto md:left-11 md:translate-x-0">
            <label className="block space-y-1">
              <div className="flex justify-between text-[#c4b599]">
                <span>Nib Thickness</span>
                <span className="tabular-nums">{strokeWidth.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={2.5}
                max={12.0}
                step={0.2}
                value={strokeWidth}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    writingPen: { ...prev.writingPen, strokeWidth: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#c4a872]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-[#c4b599]">
                <span>Ink Opacity</span>
                <span className="tabular-nums">{Math.round(inkOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.45}
                max={1.0}
                step={0.05}
                value={inkOpacity}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    writingPen: { ...prev.writingPen, inkOpacity: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#c4a872]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between border-t border-[#c4a872]/15 pt-2 text-[#cbb994]">
              <span>Parchment Ruled Lines</span>
              <input
                type="checkbox"
                checked={ruledLines}
                onChange={(e) =>
                  updateSettings((prev) => ({
                    ...prev,
                    writingPen: { ...prev.writingPen, ruledLines: e.target.checked },
                  }))
                }
                className="accent-[#c4a872]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Camera Zoom (3D mode) */}
      {!settings.environment.fallback2D && (
        <>
          <div className="mx-0.5 hidden h-5 w-px bg-[#c4a872]/20 md:mx-0 md:my-0.5 md:block md:h-px md:w-6" />
          <button
            type="button"
            onClick={() => requestZoom(0.82)}
            title="Zoom Closer to Page"
            aria-label="Zoom In"
            className="hidden h-9 w-9 items-center justify-center text-[#9d8f75] transition-colors hover:bg-[#1b1712] hover:text-[#e6d9be] md:flex"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => requestZoom(1.22)}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="hidden h-9 w-9 items-center justify-center text-[#9d8f75] transition-colors hover:bg-[#1b1712] hover:text-[#e6d9be] md:flex"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
        </>
      )}

      <div className="mx-0.5 h-5 w-px bg-[#c4a872]/20 md:mx-0 md:my-0.5 md:h-px md:w-6" />

      {/* Undo / Redo / Clear */}
      <button
        type="button"
        disabled={!canUndo || isGenerating}
        onClick={undoStroke}
        title="Undo Stroke (Ctrl+Z)"
        aria-label="Undo"
        className="flex h-9 w-9 items-center justify-center text-[#9d8f75] transition-colors hover:bg-[#1b1712] hover:text-[#e6d9be] disabled:opacity-30"
      >
        <Undo2 className="h-4 w-4" />
      </button>

      <button
        type="button"
        disabled={!canRedo || isGenerating}
        onClick={redoStroke}
        title="Redo Stroke (Ctrl+Y)"
        aria-label="Redo"
        className="flex h-9 w-9 items-center justify-center text-[#9d8f75] transition-colors hover:bg-[#1b1712] hover:text-[#e6d9be] disabled:opacity-30"
      >
        <Redo2 className="h-4 w-4" />
      </button>

      <button
        type="button"
        disabled={!hasStrokes || isGenerating}
        onClick={clearCurrentPage}
        title="Clear Ink on Page"
        aria-label="Clear Page"
        className="flex h-9 w-9 items-center justify-center text-[#a36868] transition-colors hover:bg-[#241616] hover:text-red-300 disabled:opacity-30"
      >
        <Trash2 className="h-4 w-4" />
      </button>

      <div className="mx-0.5 h-5 w-px bg-[#c4a872]/20 md:mx-0 md:my-0.5 md:h-px md:w-6" />

      {/* Auto-Respond on Pause Toggle */}
      <button
        type="button"
        onClick={() => setAutoOfferEnabled(!autoOfferEnabled)}
        title={
          autoOfferEnabled
            ? 'Auto-Respond on Pause: On (click to turn off)'
            : 'Auto-Respond on Pause: Off (click to turn on)'
        }
        aria-label="Toggle auto-respond when finished writing"
        className={`flex h-9 w-9 items-center justify-center border transition-colors ${
          autoOfferEnabled
            ? 'border-[#c4a872]/45 bg-[#201911] text-[#e4cfa0]'
            : 'border-transparent text-[#7d705b] hover:bg-[#1b1712] hover:text-[#cfc1a5]'
        }`}
      >
        <Timer className="h-4 w-4" />
      </button>

      {/* Offer Ink to Diary (Submit) */}
      <button
        type="button"
        disabled={!hasStrokes || isGenerating}
        onClick={() => {
          setOpenPopover(null);
          void submitHandwrittenPage();
        }}
        title="Offer Your Ink to the Diary (Ctrl+Enter)"
        aria-label="Offer to Diary"
        className={`flex h-9 items-center gap-1.5 border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 md:h-10 md:w-9 md:justify-center md:px-0 ${
          hasStrokes && !isGenerating
            ? 'border-[#d6b77b] bg-[#362916] text-[#faf0da] hover:bg-[#47361d]'
            : 'border-[#c4a872]/40 bg-[#2a2114] text-[#f3e6cc]'
        }`}
      >
        <Send className="h-4 w-4" />
        <span className="md:hidden">
          {generationPhase === 'interpreting' ? 'Reading...' : 'Offer'}
        </span>
      </button>
    </div>
  );
}
