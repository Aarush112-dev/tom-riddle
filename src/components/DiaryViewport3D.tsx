import { useEffect, useRef, useState } from 'react';
import { BookOpen, Pause, RotateCcw, Send, Sparkles, Square, X } from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';
import { DiarySceneManager } from '../three/DiarySceneManager';
import { WritingToolbar } from './WritingToolbar';

export function DiaryViewport3D() {
  const {
    sessionMode,
    isDiaryOpen,
    setIsDiaryOpen,
    currentSpreadIndex,
    goToNextSpread,
    goToPrevSpread,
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
    reactionSignal,
    turnSignal,
    zoomSignal,
  } = useDiary();

  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<DiarySceneManager | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [wordOverrides, setWordOverrides] = useState<Record<number, string>>({});

  useEffect(() => {
    if (uncertainReview) {
      const init: Record<number, string> = {};
      uncertainReview.uncertainSpans.forEach((sp, i) => {
        init[i] = sp.guess;
      });
      setWordOverrides(init);
    } else {
      setWordOverrides({});
    }
  }, [uncertainReview]);

  const callbacksRef = useRef({
    onOpenDiary: () => setIsDiaryOpen(true),
    onPageTurnComplete: (dir: 'next' | 'prev') => {
      if (dir === 'next') goToNextSpread();
      else goToPrevSpread();
    },
    onStrokeStart: startStroke,
    onStrokeMove: appendStrokePoint,
    onStrokeEnd: endStroke,
    onErasePoint: eraseAtPoint,
  });

  useEffect(() => {
    callbacksRef.current = {
      onOpenDiary: () => setIsDiaryOpen(true),
      onPageTurnComplete: (dir: 'next' | 'prev') => {
        if (dir === 'next') goToNextSpread();
        else goToPrevSpread();
      },
      onStrokeStart: startStroke,
      onStrokeMove: appendStrokePoint,
      onStrokeEnd: endStroke,
      onErasePoint: eraseAtPoint,
    };
  }, [
    setIsDiaryOpen,
    goToNextSpread,
    goToPrevSpread,
    startStroke,
    appendStrokePoint,
    endStroke,
    eraseAtPoint,
  ]);

  useEffect(() => {
    if (!mountRef.current) return;
    const manager = new DiarySceneManager(mountRef.current, settings, {
      onOpenDiary: () => callbacksRef.current.onOpenDiary(),
      onPageTurnComplete: (dir) => callbacksRef.current.onPageTurnComplete(dir),
      onStrokeStart: (s, x, y, p) => callbacksRef.current.onStrokeStart(s, x, y, p),
      onStrokeMove: (s, x, y, p) => callbacksRef.current.onStrokeMove(s, x, y, p),
      onStrokeEnd: () => callbacksRef.current.onStrokeEnd(),
      onErasePoint: (s, x, y) => callbacksRef.current.onErasePoint(s, x, y),
      onContextLostChange: (lost) => setContextLost(lost),
    });
    managerRef.current = manager;
    return () => {
      manager.dispose();
      managerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    managerRef.current?.setDiaryOpen(isDiaryOpen);
  }, [isDiaryOpen]);

  useEffect(() => {
    managerRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    const leftPageNumber = currentSpreadIndex * 2 + 1;
    const rightPageNumber = currentSpreadIndex * 2 + 2;
    managerRef.current?.updatePageState({
      leftPageNumber,
      rightPageNumber,
      userStrokes: activeStrokes,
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
      isTomAnimating: Boolean(animatingEntryId) || generationPhase === 'writing',
      tomRevealCharCount: revealCharCount,
      archivedSpread: archivedViewPair,
      writingTool,
    });
  }, [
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
    writingTool,
  ]);

  useEffect(() => {
    if (reactionSignal) {
      managerRef.current?.triggerTomReaction(reactionSignal);
    }
  }, [reactionSignal]);

  useEffect(() => {
    if (turnSignal) {
      managerRef.current?.triggerPageTurn(turnSignal.direction);
    }
  }, [turnSignal]);

  useEffect(() => {
    if (zoomSignal) {
      managerRef.current?.zoomCameraBy(zoomSignal.factor);
    }
  }, [zoomSignal]);

  const handleConfirmUnclearWords = () => {
    if (!uncertainReview) return;
    let resolved = uncertainReview.transcription;
    uncertainReview.uncertainSpans.forEach((sp, i) => {
      const replacement = (wordOverrides[i] ?? sp.guess).trim();
      if (replacement) {
        resolved = resolved.replace(sp.marker, replacement);
      }
    });
    // Strip any leftover [?:] brackets cleanly
    resolved = resolved.replace(/\[\?:([^\]]+)\]/g, '$1').trim();
    void confirmUncertainReview(resolved);
  };

  return (
    <div className="relative h-full w-full select-none overflow-hidden">
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Interactive 3D Tom Riddle's Diary"
      />

      {settings.environment.depthOfField > 0.05 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle at 50% 48%, transparent 54%, rgba(6,5,4,${
              0.3 * settings.environment.depthOfField
            }) 100%)`,
          }}
        />
      )}

      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0c0a09]/95 p-6 text-center">
          <div className="max-w-md border border-amber-200/20 bg-[#14110f] p-6">
            <h2 className="font-display text-2xl text-amber-100">Graphics Context Interrupted</h2>
            <p className="mt-2 text-sm text-stone-300">
              The 3D renderer paused temporarily. You can switch to 2D Reading Mode in the bottom bar at any time.
            </p>
          </div>
        </div>
      )}

      {/* Closed Diary Quiet Prompt */}
      {sessionMode !== 'welcome' && !isDiaryOpen && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-10 flex justify-center px-4">
          <button
            type="button"
            onClick={() => setIsDiaryOpen(true)}
            className="pointer-events-auto border border-[#c4a872]/30 bg-[#12100e]/92 px-6 py-2.5 font-display text-lg tracking-wide text-[#eadbc0] transition-colors hover:border-[#c4a872]/70 hover:bg-[#1b1713] focus-visible:outline-2 focus-visible:outline-amber-200"
          >
            Open the Diary
          </button>
        </div>
      )}

      {/* Floating Handwritten Tool Strip outside the parchment */}
      <WritingToolbar />

      {/* Archive Spread Return Banner */}
      {sessionMode !== 'welcome' && isDiaryOpen && archivedViewPair && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3">
          <div className="pointer-events-auto flex items-center gap-3 border border-[#c4a872]/35 bg-[#120f0c]/95 px-4 py-1.5 text-xs text-[#e8dac0] shadow-xl">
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
        </div>
      )}

      {/* Discreet Word-Level Clarification ONLY if Gemini marks specific words unclear */}
      {sessionMode !== 'welcome' && isDiaryOpen && uncertainReview && (
        <div className="pointer-events-none fixed top-14 left-1/2 z-20 w-[92vw] max-w-lg -translate-x-1/2">
          <div className="pointer-events-auto border border-[#c4a872]/45 bg-[#14100d]/96 p-3.5 text-xs text-[#efe5d0] shadow-2xl">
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
                <label key={`${sp.marker}-${i}`} className="flex items-center gap-1.5 border border-[#c4a872]/25 bg-[#1c1610] px-2 py-1">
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
                onClick={handleConfirmUnclearWords}
                className="ml-auto border border-[#c4a872]/55 bg-[#2a2216] px-3 py-1.5 text-xs font-medium text-[#f5ebd6] hover:bg-[#3a2e1d]"
              >
                Offer to Diary
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear, unobtrusive Ink Submission & Auto-Respond bar when strokes or rewritten draft words exist */}
      {sessionMode !== 'welcome' &&
        isDiaryOpen &&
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

      {/* Minimal Enchanted Phase Controls (bottom right, completely clear of parchment) */}
      {sessionMode !== 'welcome' && isDiaryOpen && (
        <div className="pointer-events-none fixed right-4 bottom-20 z-20 flex flex-col items-end gap-2">
          {errorMessage && (
            <div className="pointer-events-auto flex max-w-sm items-center gap-2.5 border border-red-400/35 bg-[#1c1111]/96 px-3.5 py-2 text-xs text-red-200 shadow-xl">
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
            <div className="pointer-events-auto flex items-center gap-2 border border-[#c4a872]/25 bg-[#120f0c]/94 px-3 py-1.5 text-xs text-[#dfd2b8] shadow-xl">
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
                  className="flex items-center gap-1 border border-[#c4a872]/35 bg-[#221c14] px-2 py-1 text-[11px] text-[#f1e4c9] hover:bg-[#31281c]"
                >
                  <Sparkles className="h-3 w-3" />
                  Reveal All
                </button>
              )}
              {isGenerating && (
                <button
                  type="button"
                  onClick={cancelGeneration}
                  className="flex items-center gap-1 border border-amber-200/30 bg-[#261816] px-2 py-1 text-[11px] text-amber-100 hover:bg-[#38221e]"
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
