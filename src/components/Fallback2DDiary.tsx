import { type PointerEvent, useEffect, useRef, useState } from 'react';
import { BookOpen, Pause, RotateCcw, Send, Sparkles, Square, X } from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';
import { renderPageToCanvas } from '../three/pageTextureRenderer';
import { createParchmentBaseCanvas } from '../three/proceduralTextures';
import { WritingToolbar } from './WritingToolbar';

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export function Fallback2DDiary() {
  const {
    sessionMode,
    isDiaryOpen,
    setIsDiaryOpen,
    currentSpreadIndex,
    writingTool,
    activeStrokes,
    dissolvingBatches,
    hasPendingInk,
    startStroke,
    appendStrokePoint,
    endStroke,
    eraseAtPoint,
    userDissolveProgress,
    visibleUserEntry,
    userTargetSide,
    userCursiveFadeIn,
    userCursiveDissolve,
    userWordFadeSpans,
    tomDissolveProgress,
    tomFadeIn,
    isInterpreting,
    visibleTomEntry,
    tomTargetSide,
    uncertainReview,
    confirmUncertainReview,
    dismissUncertainReview,
    archivedViewPair,
    returnToLiveParchment,
    isGenerating,
    generationPhase,
    errorMessage,
    clearError,
    animatingEntryId,
    revealCharCount,
    skipInkAnimation,
    submitHandwrittenPage,
    recognizedPhrase,
    isRecognizingLetters,
    isPhraseIncomplete,
    autoOfferEnabled,
    setAutoOfferEnabled,
    autoOfferSecondsLeft,
    pauseAutoOffer,
    cancelGeneration,
    retryLastSubmission,
    settings,
  } = useDiary();

  const leftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rightCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseLeftRef = useRef<HTMLCanvasElement | null>(null);
  const baseRightRef = useRef<HTMLCanvasElement | null>(null);
  const drawingPointerRef = useRef<{ id: number; side: 'left' | 'right' } | null>(null);
  const [wordOverrides, setWordOverrides] = useState<Record<number, string>>({});

  useEffect(() => {
    if (uncertainReview) {
      const init: Record<number, string> = {};
      uncertainReview.uncertainSpans.forEach((sp, i) => {
        init[i] = sp.guess;
      });
      setWordOverrides(init);
    }
  }, [uncertainReview]);

  // Rebuild parchment base when appearance or ruled lines toggle
  useEffect(() => {
    const ruled = settings.writingPen?.ruledLines ?? true;
    baseLeftRef.current = createParchmentBaseCanvas(
      settings.diaryAppearance,
      'left',
      1024,
      1400,
      ruled,
    );
    baseRightRef.current = createParchmentBaseCanvas(
      settings.diaryAppearance,
      'right',
      1024,
      1400,
      ruled,
    );
  }, [settings.diaryAppearance, settings.writingPen?.ruledLines]);

  // Render pages cleanly onto both 2D canvases
  useEffect(() => {
    if (!isDiaryOpen) return;
    let raf = 0;

    const renderFrame = (timeMs: number) => {
      const timeSec = timeMs / 1000;
      const leftEl = leftCanvasRef.current;
      const rightEl = rightCanvasRef.current;
      const baseL = baseLeftRef.current;
      const baseR = baseRightRef.current;
      const leftPageNumber = currentSpreadIndex * 2 + 1;
      const rightPageNumber = currentSpreadIndex * 2 + 2;

      if (leftEl && baseL) {
        renderPageToCanvas({
          canvas: leftEl,
          baseParchment: baseL,
          side: 'left',
          pageNumber: leftPageNumber,
          appearance: settings.diaryAppearance,
          typography: settings.typography,
          userStrokes: activeStrokes.filter((s) => s.side === 'left'),
          dissolvingBatches: dissolvingBatches
            .map((b) => ({
              ...b,
              strokes: b.strokes.filter((s) => s.side === 'left'),
            }))
            .filter((b) => b.strokes.length > 0),
          userDissolveProgress,
          isInterpreting,
          visibleUserEntry,
          userTargetSide,
          userCursiveFadeIn,
          userCursiveDissolve,
          userWordFadeSpans,
          visibleTomEntry,
          tomTargetSide,
          isTomAnimating: Boolean(animatingEntryId) || generationPhase === 'writing',
          tomRevealCharCount: revealCharCount,
          tomFadeIn,
          tomDissolveProgress,
          archivedSpread: archivedViewPair,
          inkPulsePhase: timeSec,
        });
      }

      if (rightEl && baseR) {
        renderPageToCanvas({
          canvas: rightEl,
          baseParchment: baseR,
          side: 'right',
          pageNumber: rightPageNumber,
          appearance: settings.diaryAppearance,
          typography: settings.typography,
          userStrokes: activeStrokes.filter((s) => s.side === 'right'),
          dissolvingBatches: dissolvingBatches
            .map((b) => ({
              ...b,
              strokes: b.strokes.filter((s) => s.side === 'right'),
            }))
            .filter((b) => b.strokes.length > 0),
          userDissolveProgress,
          isInterpreting,
          visibleUserEntry,
          userTargetSide,
          userCursiveFadeIn,
          userCursiveDissolve,
          userWordFadeSpans,
          visibleTomEntry,
          tomTargetSide,
          isTomAnimating: Boolean(animatingEntryId) || generationPhase === 'writing',
          tomRevealCharCount: revealCharCount,
          tomFadeIn,
          tomDissolveProgress,
          archivedSpread: archivedViewPair,
          inkPulsePhase: timeSec,
        });
      }

      const nowMs = performance.now();
      const hasWordTransitions =
        dissolvingBatches.some((b) => nowMs < b.startAt + b.durationMs + 50) ||
        userWordFadeSpans.some((sp) => nowMs < sp.fadeStartAt + sp.durationMs + 50);

      const animActive =
        isInterpreting ||
        Boolean(animatingEntryId) ||
        generationPhase === 'writing' ||
        hasWordTransitions ||
        (userDissolveProgress > 0 && userDissolveProgress < 1) ||
        (userCursiveFadeIn > 0 && userCursiveFadeIn < 1) ||
        (userCursiveDissolve > 0 && userCursiveDissolve < 1) ||
        (tomFadeIn > 0 && tomFadeIn < 1) ||
        (tomDissolveProgress > 0 && tomDissolveProgress < 1);

      if (animActive) {
        raf = requestAnimationFrame(renderFrame);
      }
    };

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) {
          raf = requestAnimationFrame(renderFrame);
        }
      });
    }

    raf = requestAnimationFrame(renderFrame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [
    isDiaryOpen,
    currentSpreadIndex,
    activeStrokes,
    dissolvingBatches,
    userDissolveProgress,
    visibleUserEntry,
    userTargetSide,
    userCursiveFadeIn,
    userCursiveDissolve,
    userWordFadeSpans,
    tomDissolveProgress,
    tomFadeIn,
    isInterpreting,
    visibleTomEntry,
    tomTargetSide,
    animatingEntryId,
    generationPhase,
    revealCharCount,
    archivedViewPair,
    settings.diaryAppearance,
    settings.typography,
  ]);

  if (!isDiaryOpen) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#0c0a08] p-6">
        <button
          type="button"
          onClick={() => setIsDiaryOpen(true)}
          className="group relative flex h-[420px] w-[300px] flex-col items-center justify-between border border-[#c4a872]/25 p-8 shadow-2xl transition-transform duration-300 hover:-translate-y-1"
          style={{ backgroundColor: settings.diaryAppearance.leatherColor }}
        >
          <div className="w-full border border-[#c4a872]/20 p-4 text-center">
            <span className="font-display text-xs tracking-[0.25em] text-[#c4a872]/60 uppercase">
              2D Parchment Mode
            </span>
          </div>
          <div className="text-center">
            <p className="font-display text-2xl tracking-wide text-[#eadbc0]">
              Click to Open
            </p>
            <p className="mt-2 text-xs text-[#a5967e]">T. M. Riddle</p>
          </div>
          <div className="w-full border-t border-[#c4a872]/20 pt-3 text-center text-[11px] text-[#9c8c72]">
            Tap to break the stillness
          </div>
        </button>
      </div>
    );
  }

  const getNormCoords = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
  ) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clamp((clientX - rect.left) / rect.width, 0.005, 0.995),
      y: clamp((clientY - rect.top) / rect.height, 0.005, 0.995),
    };
  };

  const handleCanvasPointerDown = (
    side: 'left' | 'right',
    e: PointerEvent<HTMLCanvasElement>,
  ) => {
    if (e.button !== 0 || writingTool === 'pan') return;
    const canvas = e.currentTarget;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const { x, y } = getNormCoords(canvas, e.clientX, e.clientY);
    const p = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
    drawingPointerRef.current = { id: e.pointerId, side };

    if (writingTool === 'pen') {
      startStroke(side, x, y, p);
    } else if (writingTool === 'eraser') {
      eraseAtPoint(side, x, y);
    }
  };

  const handleCanvasPointerMove = (
    side: 'left' | 'right',
    e: PointerEvent<HTMLCanvasElement>,
  ) => {
    if (
      !drawingPointerRef.current ||
      drawingPointerRef.current.id !== e.pointerId ||
      drawingPointerRef.current.side !== side
    ) {
      return;
    }
    const canvas = e.currentTarget;
    const coalesced =
      typeof e.nativeEvent.getCoalescedEvents === 'function'
        ? e.nativeEvent.getCoalescedEvents()
        : [e.nativeEvent];
    const events = coalesced.length > 0 ? coalesced : [e.nativeEvent];

    for (const ce of events) {
      const { x, y } = getNormCoords(canvas, ce.clientX, ce.clientY);
      const p = ce.pointerType === 'pen' && ce.pressure > 0 ? ce.pressure : 0.5;
      if (writingTool === 'pen') {
        appendStrokePoint(side, x, y, p);
      } else if (writingTool === 'eraser') {
        eraseAtPoint(side, x, y);
      }
    }
  };

  const handleCanvasPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingPointerRef.current || drawingPointerRef.current.id !== e.pointerId) return;
    drawingPointerRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (writingTool === 'pen') {
      endStroke();
    }
  };

  const handleConfirmWords = () => {
    if (!uncertainReview) return;
    let resolved = uncertainReview.transcription;
    uncertainReview.uncertainSpans.forEach((sp, i) => {
      const val = (wordOverrides[i] ?? sp.guess).trim();
      if (val) resolved = resolved.replace(sp.marker, val);
    });
    resolved = resolved.replace(/\[\?:([^\]]+)\]/g, '$1').trim();
    void confirmUncertainReview(resolved);
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-[#0c0a08] px-4 pt-16 pb-28 md:pl-16">
      <div
        className="grid max-h-[82vh] w-full max-w-5xl grid-cols-2 overflow-hidden border-8 shadow-2xl"
        style={{
          borderColor: settings.diaryAppearance.leatherColor,
          aspectRatio: '2048 / 1400',
        }}
      >
        <canvas
          ref={leftCanvasRef}
          width={1024}
          height={1400}
          onPointerDown={(e) => handleCanvasPointerDown('left', e)}
          onPointerMove={(e) => handleCanvasPointerMove('left', e)}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className="h-full w-full touch-none border-r border-[#7c613e]/35"
          style={{
            cursor:
              writingTool === 'pen'
                ? 'crosshair'
                : writingTool === 'eraser'
                  ? 'cell'
                  : 'default',
          }}
        />
        <canvas
          ref={rightCanvasRef}
          width={1024}
          height={1400}
          onPointerDown={(e) => handleCanvasPointerDown('right', e)}
          onPointerMove={(e) => handleCanvasPointerMove('right', e)}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          className="h-full w-full touch-none"
          style={{
            cursor:
              writingTool === 'pen'
                ? 'crosshair'
                : writingTool === 'eraser'
                  ? 'cell'
                  : 'default',
          }}
        />
      </div>

      <WritingToolbar />

      {sessionMode !== 'welcome' && archivedViewPair && (
        <div className="fixed top-14 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 border border-[#c4a872]/35 bg-[#120f0c]/95 px-4 py-1.5 text-xs text-[#e8dac0] shadow-xl">
          <BookOpen className="h-3.5 w-3.5 text-[#c4a872]" />
          <span>Viewing Archive · Page {archivedViewPair.pageNumber}</span>
          <button
            type="button"
            onClick={returnToLiveParchment}
            className="border border-[#c4a872]/45 bg-[#2a2115] px-2.5 py-0.5 text-[11px] text-[#f5ebd6] hover:bg-[#3a2e1d]"
          >
            Return to Live Parchment
          </button>
        </div>
      )}

      {sessionMode !== 'welcome' && uncertainReview && (
        <div className="fixed top-14 left-1/2 z-20 w-[92vw] max-w-lg -translate-x-1/2 border border-[#c4a872]/45 bg-[#14100d]/96 p-3.5 text-xs text-[#efe5d0] shadow-2xl">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-sm text-[#e7d4af]">
              Confirm unclear handwritten word{uncertainReview.uncertainSpans.length > 1 ? 's' : ''}
            </p>
            <button
              type="button"
              onClick={dismissUncertainReview}
              aria-label="Cancel review"
              className="p-1 text-[#9c8e75] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {uncertainReview.uncertainSpans.map((sp, i) => (
              <label
                key={`${sp.marker}-${i}`}
                className="flex items-center gap-1.5 border border-[#c4a872]/25 bg-[#1c1610] px-2 py-1"
              >
                <span className="text-[11px] text-[#9b8d74]">Word {i + 1}:</span>
                <input
                  type="text"
                  value={wordOverrides[i] ?? sp.guess}
                  onChange={(e) =>
                    setWordOverrides((prev) => ({ ...prev, [i]: e.target.value }))
                  }
                  className="w-28 bg-transparent text-xs text-[#f5ebd6] focus:outline-none"
                />
              </label>
            ))}
            <button
              type="button"
              onClick={handleConfirmWords}
              className="ml-auto border border-[#c4a872]/55 bg-[#2a2216] px-3 py-1.5 text-xs font-medium text-[#f5ebd6] hover:bg-[#3a2e1d]"
            >
              Offer to Diary
            </button>
          </div>
        </div>
      )}

      {sessionMode !== 'welcome' &&
        hasPendingInk &&
        !isGenerating &&
        !uncertainReview &&
        !archivedViewPair && (
          <div className="pointer-events-none fixed inset-x-0 bottom-36 z-20 flex justify-center px-4 md:bottom-[5.25rem]">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5 border border-[#c4a872]/40 bg-[#120f0c]/95 px-3.5 py-1.5 text-xs text-[#efe5d0] shadow-2xl">
              {recognizedPhrase ? (
                <span
                  className="max-w-[220px] truncate border-r border-[#c4a872]/25 pr-2.5 font-serif italic text-[#efe3c6]"
                  title={recognizedPhrase}
                >
                  “{recognizedPhrase}”
                </span>
              ) : isRecognizingLetters ? (
                <span className="border-r border-[#c4a872]/25 pr-2.5 italic text-[#b5a37f]">
                  Reading letter…
                </span>
              ) : null}

              {autoOfferSecondsLeft !== null ? (
                <>
                  <span className="tabular-nums text-[#cdb686]">
                    Replying in {autoOfferSecondsLeft}s…
                  </span>
                  <button
                    type="button"
                    onClick={pauseAutoOffer}
                    className="flex items-center gap-1 border border-[#c4a872]/30 bg-[#1d1812] px-2.5 py-1 text-[11px] text-[#d6c7ae] hover:bg-[#2a2219]"
                  >
                    <Pause className="h-3 w-3" />
                    Keep Writing
                  </button>
                </>
              ) : isRecognizingLetters ? (
                <span className="text-[11px] text-[#a7987e]">Reading letters…</span>
              ) : isPhraseIncomplete && activeStrokes.length === 0 ? (
                <span className="text-[11px] italic text-[#b5a37f]">Finish your phrase…</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setAutoOfferEnabled(!autoOfferEnabled)}
                  className="text-[11px] text-[#a7987e] underline underline-offset-2 hover:text-[#e6d7ba]"
                >
                  {autoOfferEnabled ? 'Auto-respond on' : 'Enable auto-respond'}
                </button>
              )}

              <button
                type="button"
                onClick={() => void submitHandwrittenPage()}
                className="flex items-center gap-1.5 border border-[#d4b67a]/65 bg-[#2d2214] px-3 py-1 text-xs font-medium text-[#faf0da] transition-colors hover:bg-[#3f301c]"
              >
                <Send className="h-3.5 w-3.5" />
                Offer Ink to Diary
              </button>
            </div>
          </div>
        )}

      {(errorMessage || isGenerating || animatingEntryId) && (
        <div className="fixed right-4 bottom-20 z-20 flex flex-col items-end gap-2">
          {errorMessage && (
            <div className="flex max-w-sm items-center gap-2.5 border border-red-400/35 bg-[#1c1111]/96 px-3.5 py-2 text-xs text-red-200 shadow-xl">
              <span className="flex-1">{errorMessage}</span>
              <button
                type="button"
                onClick={() => void retryLastSubmission()}
                className="flex items-center gap-1 border border-red-300/30 px-2 py-1 text-[11px] text-red-100 hover:bg-red-900/40"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss error"
                className="p-0.5 text-red-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {(isGenerating || animatingEntryId) && (
            <div className="flex items-center gap-2 border border-[#c4a872]/25 bg-[#120f0c]/94 px-3 py-1.5 text-xs text-[#dfd2b8] shadow-xl">
              <span className="italic text-[#cdb686]">
                {generationPhase === 'interpreting'
                  ? 'Reading your ink...'
                  : generationPhase === 'rewriting'
                    ? 'Rewriting into cursive...'
                    : generationPhase === 'pondering'
                      ? 'The parchment absorbs your words...'
                      : 'Ink is emerging...'}
              </span>
              {animatingEntryId && (
                <button
                  type="button"
                  onClick={skipInkAnimation}
                  className="flex items-center gap-1 border border-[#c4a872]/35 bg-[#221c14] px-2 py-1 text-[11px] text-[#f1e4c9]"
                >
                  <Sparkles className="h-3 w-3" />
                  Reveal All
                </button>
              )}
              {isGenerating && (
                <button
                  type="button"
                  onClick={cancelGeneration}
                  className="flex items-center gap-1 border border-amber-200/30 bg-[#261816] px-2 py-1 text-[11px] text-amber-100"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
