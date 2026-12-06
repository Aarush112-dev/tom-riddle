import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { soundEngine } from '../audio/soundEngine';
import { DEFAULT_SETTINGS } from '../constants/presets';
import { auth, googleProvider } from '../firebase';
import {
  clearAllMemoriesInFirestore,
  compressStrokesForStorage,
  createEntityId,
  deleteEntryFromFirestore,
  deleteMemoryFromFirestore,
  ensureUserProfile,
  guestStorage,
  importGuestDiaryToFirestore,
  loadUserEntries,
  loadUserMemories,
  loadUserSettings,
  loadUserSummaries,
  mergeSettingsWithDefaults,
  saveEntryToFirestore,
  saveMemoryToFirestore,
  saveSummaryToFirestore,
  saveUserSettings,
} from '../services/diaryStorage';
import { fetchEmbedding, retrieveRelevantContext } from '../services/memoryService';
import {
  clusterStrokesIntoLetters,
  groupClustersIntoWords,
  LetterCluster,
  renderLetterClusterForRecognition,
  renderWordGroupForRecognition,
} from '../three/letterClusterer';
import { findStrokeIdAtPoint } from '../three/strokeRenderer';
import {
  ActiveDrawer,
  ConversationSummary,
  DiaryEntry,
  DiaryMemory,
  DiarySettings,
  DissolvingStrokeBatch,
  HandwritingStroke,
  MemoryCategory,
  PaginatedPage,
  RetrievedContextItem,
  RewrittenWordFadeSpan,
  WritingTool,
} from '../types/diary';
import { countWords, paginateDiaryEntries } from '../utils/pagination';

interface RewrittenWordItem {
  id: string;
  text: string;
  side: 'left' | 'right';
  spaceBefore: boolean;
  newlineBefore: boolean;
  fadeStartAt: number;
  durationMs: number;
  strokes: HandwritingStroke[];
}

interface UndoSnapshot {
  strokes: HandwritingStroke[];
  rewrittenWords: RewrittenWordItem[];
}

function buildDraftFromWords(words: RewrittenWordItem[]): {
  text: string;
  spans: RewrittenWordFadeSpan[];
} {
  let out = '';
  const spans: RewrittenWordFadeSpan[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const isPurePunct = /^[.,?!:;'\u2019]+$/.test(w.text);
    if (out.length > 0) {
      if (w.newlineBefore) {
        out += '\n';
      } else if (w.spaceBefore && !isPurePunct) {
        out += ' ';
      }
    }
    const startChar = out.length;
    out += w.text;
    const endChar = out.length;
    spans.push({
      startChar,
      endChar,
      fadeStartAt: w.fadeStartAt,
      durationMs: w.durationMs,
    });
  }
  return { text: out, spans };
}

export type SessionMode = 'welcome' | 'guest' | 'authenticated';

export interface UncertainReviewState {
  transcription: string;
  uncertainSpans: Array<{ marker: string; guess: string }>;
}

export interface ArchivedViewPair {
  userEntry?: DiaryEntry | null;
  tomEntry?: DiaryEntry | null;
  pageNumber: number;
}

interface GuestImportOffer {
  entries: DiaryEntry[];
  memories: DiaryMemory[];
  summaries: ConversationSummary[];
  settings: DiarySettings;
}

interface DiaryContextValue {
  sessionMode: SessionMode;
  user: User | null;
  authReady: boolean;
  isLoadingData: boolean;
  isDiaryOpen: boolean;
  setIsDiaryOpen: (open: boolean) => void;
  entries: DiaryEntry[];
  pages: PaginatedPage[];
  currentSpreadIndex: number;
  setCurrentSpreadIndex: (index: number) => void;
  goToNextSpread: () => void;
  goToPrevSpread: () => void;
  createNewPage: () => void;
  jumpToPage: (pageNumber: number) => void;

  // Freehand Handwriting Engine
  writingTool: WritingTool;
  setWritingTool: (tool: WritingTool) => void;
  activeStrokes: HandwritingStroke[];
  dissolvingBatches: DissolvingStrokeBatch[];
  hasPendingInk: boolean;
  canUndo: boolean;
  canRedo: boolean;
  startStroke: (side: 'left' | 'right', x: number, y: number, pressure: number) => void;
  appendStrokePoint: (side: 'left' | 'right', x: number, y: number, pressure: number) => void;
  endStroke: () => void;
  eraseAtPoint: (side: 'left' | 'right', x: number, y: number) => void;
  undoStroke: () => void;
  redoStroke: () => void;
  clearCurrentPage: () => void;

  // Enchanted Page Ink States
  userDissolveProgress: number;
  visibleUserEntry: DiaryEntry | null;
  userTargetSide: 'left' | 'right';
  userCursiveFadeIn: number;
  userCursiveDissolve: number;
  userWordFadeSpans: RewrittenWordFadeSpan[];
  tomDissolveProgress: number;
  tomFadeIn: number;
  isInterpreting: boolean;
  visibleTomEntry: DiaryEntry | null;
  tomTargetSide: 'left' | 'right';
  uncertainReview: UncertainReviewState | null;
  confirmUncertainReview: (resolvedText: string) => Promise<void>;
  dismissUncertainReview: () => void;

  // Archive spread inspection
  archivedViewPair: ArchivedViewPair | null;
  viewArchivedExchange: (entry: DiaryEntry) => void;
  returnToLiveParchment: () => void;

  isGenerating: boolean;
  generationPhase: 'idle' | 'interpreting' | 'rewriting' | 'pondering' | 'writing';
  errorMessage: string | null;
  clearError: () => void;
  animatingEntryId: string | null;
  revealCharCount: number;
  skipInkAnimation: () => void;

  submitHandwrittenPage: () => Promise<void>;
  recognizedPhrase: string;
  isRecognizingLetters: boolean;
  isPhraseIncomplete: boolean;
  autoOfferEnabled: boolean;
  setAutoOfferEnabled: (enabled: boolean) => void;
  autoOfferSecondsLeft: number | null;
  pauseAutoOffer: () => void;
  cancelGeneration: () => void;
  regenerateLastResponse: () => Promise<void>;
  retryLastSubmission: () => Promise<void>;
  updateEntryContent: (entryId: string, newContent: string) => Promise<void>;
  deleteEntry: (entryId: string) => Promise<void>;

  memories: DiaryMemory[];
  summaries: ConversationSummary[];
  lastContextSources: RetrievedContextItem[];
  updateMemoryItem: (memoryId: string, content: string, category: MemoryCategory) => Promise<void>;
  deleteMemoryItem: (memoryId: string) => Promise<void>;
  clearAllMemories: () => Promise<void>;

  settings: DiarySettings;
  updateSettings: (updater: (prev: DiarySettings) => DiarySettings) => void;
  resetSettings: () => void;

  activeDrawer: ActiveDrawer;
  setActiveDrawer: (drawer: ActiveDrawer) => void;

  enterGuestMode: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  clearGuestSession: () => void;

  guestImportOffer: GuestImportOffer | null;
  confirmImportGuestDiary: () => Promise<void>;
  dismissImportGuestDiary: () => void;

  reactionSignal: { id: number; candleFlicker: boolean; pageTremor: boolean } | null;
  turnSignal: { id: number; direction: 'next' | 'prev' } | null;
  zoomSignal: { id: number; factor: number } | null;
  requestZoom: (factor: number) => void;
}

const DiaryContext = createContext<DiaryContextValue | null>(null);

export function DiaryProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [sessionMode, setSessionMode] = useState<SessionMode>('welcome');
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [isDiaryOpen, setIsDiaryOpenState] = useState(false);
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [memories, setMemories] = useState<DiaryMemory[]>([]);
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [settings, setSettings] = useState<DiarySettings>(() =>
    structuredClone(DEFAULT_SETTINGS),
  );
  const [minPageCount, setMinPageCount] = useState(2);
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState(0);

  // Freehand handwriting state
  const [writingTool, setWritingTool] = useState<WritingTool>('pen');
  const [activeStrokes, setActiveStrokes] = useState<HandwritingStroke[]>([]);
  const [rewrittenWords, setRewrittenWords] = useState<RewrittenWordItem[]>([]);
  const [dissolvingBatches, setDissolvingBatches] = useState<DissolvingStrokeBatch[]>([]);
  const [userWordFadeSpans, setUserWordFadeSpans] = useState<RewrittenWordFadeSpan[]>([]);
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<UndoSnapshot[]>([]);

  // Enchanted page reaction states
  const [userDissolveProgress, setUserDissolveProgress] = useState(0);
  const [visibleUserEntry, setVisibleUserEntry] = useState<DiaryEntry | null>(null);
  const [userTargetSide, setUserTargetSide] = useState<'left' | 'right'>('left');
  const [userCursiveFadeIn, setUserCursiveFadeIn] = useState(0);
  const [userCursiveDissolve, setUserCursiveDissolve] = useState(0);
  const [tomDissolveProgress, setTomDissolveProgress] = useState(0);
  const [tomFadeIn, setTomFadeIn] = useState(1);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [visibleTomEntry, setVisibleTomEntry] = useState<DiaryEntry | null>(null);
  const [tomTargetSide, setTomTargetSide] = useState<'left' | 'right'>('right');
  const [uncertainReview, setUncertainReview] = useState<UncertainReviewState | null>(null);
  const [archivedViewPair, setArchivedViewPair] = useState<ArchivedViewPair | null>(null);

  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationPhase, setGenerationPhase] = useState<
    'idle' | 'interpreting' | 'rewriting' | 'pondering' | 'writing'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastContextSources, setLastContextSources] = useState<RetrievedContextItem[]>([]);

  const [animatingEntryId, setAnimatingEntryId] = useState<string | null>(null);
  const [revealCharCount, setRevealCharCount] = useState<number>(Infinity);

  const [guestImportOffer, setGuestImportOffer] = useState<GuestImportOffer | null>(null);
  const [reactionSignal, setReactionSignal] = useState<{
    id: number;
    candleFlicker: boolean;
    pageTremor: boolean;
  } | null>(null);
  const [turnSignal, setTurnSignal] = useState<{
    id: number;
    direction: 'next' | 'prev';
  } | null>(null);
  const [zoomSignal, setZoomSignal] = useState<{ id: number; factor: number } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastSubmissionRef = useRef<{ text: string; strokes: HandwritingStroke[] } | null>(
    null,
  );
  const pendingRecognitionRef = useRef<{
    strokes: HandwritingStroke[];
    transcription: string;
  } | null>(null);
  const settingsSaveTimer = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const targetRevealLenRef = useRef<number>(0);

  const strokesRef = useRef<HandwritingStroke[]>([]);
  strokesRef.current = activeStrokes;
  const rewrittenWordsRef = useRef<RewrittenWordItem[]>([]);
  rewrittenWordsRef.current = rewrittenWords;
  const draftEntryIdRef = useRef<string>(createEntityId('u'));
  const activeStrokeIdRef = useRef<string | null>(null);
  const strokeOriginTimestampRef = useRef<number>(0);
  const tomDissolvingRef = useRef<boolean>(false);
  const visibleUserRef = useRef<DiaryEntry | null>(null);
  visibleUserRef.current = visibleUserEntry;
  const visibleTomRef = useRef<DiaryEntry | null>(null);
  visibleTomRef.current = visibleTomEntry;
  const lastSoundTickRef = useRef<number>(0);

  const [recognizedPhrase, setRecognizedPhrase] = useState('');
  const [isRecognizingLetters, setIsRecognizingLetters] = useState(false);
  const [isPhraseIncomplete, setIsPhraseIncomplete] = useState(false);

  const [autoOfferEnabled, setAutoOfferEnabledState] = useState(true);
  const [autoOfferSecondsLeft, setAutoOfferSecondsLeft] = useState<number | null>(null);
  const autoOfferEnabledRef = useRef(true);
  autoOfferEnabledRef.current = autoOfferEnabled;
  const autoOfferIntervalRef = useRef<number | null>(null);
  const letterDebounceRef = useRef<number | null>(null);
  const wordRewriteTimerRef = useRef<number | null>(null);
  const recognitionEpochRef = useRef(0);
  const recognizeWorkerPromiseRef = useRef<Promise<void> | null>(null);
  const letterCacheRef = useRef<
    Map<
      string,
      { status: 'pending' | 'done'; text: string; isIllegible: boolean; transientError?: boolean }
    >
  >(new Map());
  const wordCacheRef = useRef<
    Map<string, { text: string; isIllegible: boolean; transientError?: boolean }>
  >(new Map());
  const isGeneratingRef = useRef(false);
  isGeneratingRef.current = isGenerating;
  const writingToolRef = useRef<WritingTool>(writingTool);
  writingToolRef.current = writingTool;
  const submitHandwrittenRef = useRef<() => Promise<void>>(async () => {});

  const clearAutoOfferTimer = useCallback(() => {
    if (autoOfferIntervalRef.current !== null) {
      window.clearInterval(autoOfferIntervalRef.current);
      autoOfferIntervalRef.current = null;
    }
    setAutoOfferSecondsLeft(null);
  }, []);

  const clearLetterDebounce = useCallback(() => {
    if (letterDebounceRef.current !== null) {
      window.clearTimeout(letterDebounceRef.current);
      letterDebounceRef.current = null;
    }
  }, []);

  const clearWordRewriteTimer = useCallback(() => {
    if (wordRewriteTimerRef.current !== null) {
      window.clearTimeout(wordRewriteTimerRef.current);
      wordRewriteTimerRef.current = null;
    }
  }, []);

  const resetLetterRecognitionState = useCallback(() => {
    recognitionEpochRef.current += 1;
    clearLetterDebounce();
    clearWordRewriteTimer();
    clearAutoOfferTimer();
    letterCacheRef.current.clear();
    wordCacheRef.current.clear();
    setRecognizedPhrase('');
    setIsRecognizingLetters(false);
    setIsPhraseIncomplete(false);
  }, [clearAutoOfferTimer, clearLetterDebounce, clearWordRewriteTimer]);

  const assemblePhraseFromClusters = useCallback((clusters: LetterCluster[]): string => {
    let out = '';
    let pendingNewline = false;
    let pendingSpace = false;

    for (const c of clusters) {
      if (c.newlineBefore) {
        pendingNewline = true;
        pendingSpace = false;
      } else if (c.spaceBefore) {
        pendingSpace = true;
      }

      const cached = letterCacheRef.current.get(c.signature);
      if (cached && cached.status === 'done' && !cached.isIllegible && cached.text) {
        const isPurePunctuation = /^[.,?!:;'\u2019]+$/.test(cached.text);
        if (out.length > 0) {
          if (pendingNewline) {
            out += '\n';
          } else if (pendingSpace && !isPurePunctuation) {
            out += ' ';
          }
        }
        out += cached.text;
        pendingNewline = false;
        pendingSpace = false;
      }
    }

    return out
      .replace(/ +([.,?!:;])/g, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }, []);

  const combineDraftAndClusters = useCallback(
    (words: RewrittenWordItem[], clusters: LetterCluster[]): string => {
      const draftText = buildDraftFromWords(words).text;
      const tailText = assemblePhraseFromClusters(clusters);
      if (!draftText) return tailText;
      if (!tailText) return draftText;
      const isPurePunct = /^[.,?!:;'\u2019]+$/.test(tailText);
      return isPurePunct ? `${draftText}${tailText}` : `${draftText} ${tailText}`;
    },
    [assemblePhraseFromClusters],
  );

  const syncCursiveDraftDisplay = useCallback(
    (words: RewrittenWordItem[]) => {
      if (words.length === 0) {
        setVisibleUserEntry(null);
        setUserWordFadeSpans([]);
        setUserCursiveFadeIn(0);
        return;
      }
      const { text, spans } = buildDraftFromWords(words);
      const side = words[0].side;
      const activePageNum =
        side === 'right' ? currentSpreadIndex * 2 + 2 : currentSpreadIndex * 2 + 1;
      setUserTargetSide(side);
      setUserWordFadeSpans(spans);
      setUserCursiveDissolve(0);
      setUserCursiveFadeIn(1);
      setVisibleUserEntry({
        id: draftEntryIdRef.current,
        ownerId: user?.uid ?? 'guest',
        author: 'user',
        content: text,
        pageNumber: activePageNum,
        spreadIndex: currentSpreadIndex,
        inkColor: settings.writingPen.inkColor,
        fontFamily: settings.typography.userFont || 'Caveat',
        wordCount: countWords(text),
        displayTimestamp: Date.now(),
      });
    },
    [
      currentSpreadIndex,
      settings.typography.userFont,
      settings.writingPen.inkColor,
      user?.uid,
    ],
  );

  const enqueueDissolvingStrokes = useCallback(
    (strokes: HandwritingStroke[]) => {
      if (strokes.length === 0) return;
      const durationMs = settings.environment.reducedMotion ? 0 : 480;
      const batchId = createEntityId('diss');
      const batch: DissolvingStrokeBatch = {
        id: batchId,
        strokes,
        startAt: performance.now(),
        durationMs,
      };
      setDissolvingBatches((prev) => [...prev, batch]);
      window.setTimeout(() => {
        setDissolvingBatches((prev) => prev.filter((b) => b.id !== batchId));
      }, durationMs + 140);
    },
    [settings.environment.reducedMotion],
  );

  const setAutoOfferEnabled = useCallback(
    (enabled: boolean) => {
      setAutoOfferEnabledState(enabled);
      autoOfferEnabledRef.current = enabled;
      if (!enabled) {
        clearAutoOfferTimer();
      }
    },
    [clearAutoOfferTimer],
  );

  const pauseAutoOffer = useCallback(() => {
    clearAutoOfferTimer();
    setAutoOfferEnabledState(false);
    autoOfferEnabledRef.current = false;
  }, [clearAutoOfferTimer]);

  const recognizeWordGroup = useCallback(
    async (
      group: LetterCluster[],
      previousContext: string,
    ): Promise<{ text: string; isIllegible: boolean; transientError?: boolean }> => {
      const wordSig = group.map((c) => c.signature).join('|');
      const cached = wordCacheRef.current.get(wordSig);
      if (cached && !cached.transientError) {
        return cached;
      }

      const dataUrl = renderWordGroupForRecognition(group);
      if (!dataUrl) {
        const resObj = { text: '', isIllegible: true };
        wordCacheRef.current.set(wordSig, resObj);
        return resObj;
      }

      try {
        const res = await fetch('/api/diary/recognize-word', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: dataUrl,
            previousContext: previousContext.slice(-60),
          }),
        });
        if (!res.ok) {
          const resObj = { text: '', isIllegible: true, transientError: true };
          wordCacheRef.current.set(wordSig, resObj);
          return resObj;
        }
        const data = (await res.json()) as {
          text?: string;
          isIllegible?: boolean;
        };
        const text = (data.text || '').trim();
        const isIllegible = Boolean(data.isIllegible) || !text;
        const resObj = {
          text: isIllegible ? '' : text,
          isIllegible,
          transientError: false,
        };
        wordCacheRef.current.set(wordSig, resObj);
        return resObj;
      } catch {
        const resObj = { text: '', isIllegible: true, transientError: true };
        wordCacheRef.current.set(wordSig, resObj);
        return resObj;
      }
    },
    [],
  );

  const rewriteCompletedWords = useCallback(
    async (allowTrailingWord: boolean, startEpoch: number): Promise<boolean> => {
      const initialClusters = clusterStrokesIntoLetters(strokesRef.current);
      if (initialClusters.length === 0) return false;

      const initialGroups = groupClustersIntoWords(initialClusters);
      const reduced = settings.environment.reducedMotion;
      let changed = false;

      for (let gi = 0; gi < initialGroups.length; gi++) {
        if (recognitionEpochRef.current !== startEpoch || isGeneratingRef.current) {
          break;
        }
        const group = initialGroups[gi];
        const hasNextWord = gi < initialGroups.length - 1;

        if (!hasNextWord) {
          if (!allowTrailingWord || activeStrokeIdRef.current !== null) {
            break;
          }
        }

        const wordStrokes = group.flatMap((c) => c.strokes);
        const wordStrokeIds = new Set(wordStrokes.map((s) => s.id));
        if (
          activeStrokeIdRef.current !== null &&
          wordStrokeIds.has(activeStrokeIdRef.current)
        ) {
          break;
        }

        // Verify exact word reading with full-word crop when multi-cluster, wide cursive, or unclear
        let wordText = '';
        if (group.length === 1) {
          const c = group[0];
          const cCached = letterCacheRef.current.get(c.signature);
          const lineH = Math.max(0.032, c.lineMaxY - c.lineMinY);
          const glyphW = c.maxX - c.minX;
          const looksUnderReadWide =
            Boolean(cCached && !cCached.isIllegible && cCached.text.length <= 2) &&
            glyphW > lineH * 1.15;

          if (
            cCached &&
            cCached.status === 'done' &&
            !cCached.transientError &&
            !cCached.isIllegible &&
            cCached.text &&
            !looksUnderReadWide
          ) {
            wordText = cCached.text.trim();
          }
        }

        if (!wordText) {
          const prevText = buildDraftFromWords(rewrittenWordsRef.current).text;
          setIsRecognizingLetters(true);
          const verified = await recognizeWordGroup(group, prevText);
          if (recognitionEpochRef.current !== startEpoch || isGeneratingRef.current) {
            break;
          }
          if (!verified.isIllegible && verified.text) {
            wordText = verified.text.trim();
          } else {
            const fallback = assemblePhraseFromClusters(group).trim();
            if (fallback) {
              wordText = fallback;
            }
          }
        }

        // Re-check strokes weren't erased or rewritten concurrently while awaiting verification
        const liveStrokeIds = new Set(strokesRef.current.map((s) => s.id));
        const allStillPresent = wordStrokes.every((s) => liveStrokeIds.has(s.id));
        if (!allStillPresent) {
          continue;
        }

        const hasReadable = /[a-zA-Z0-9\u00C0-\u024F.,?!:;'\u2019-]/.test(wordText);
        if (!hasReadable) {
          break;
        }

        const firstCluster = group[0];
        const nextWords = [...rewrittenWordsRef.current];
        const tokens = wordText.split(/\s+/).filter(Boolean);
        const nowMs = performance.now();

        for (let ti = 0; ti < tokens.length; ti++) {
          const isFirstToken = ti === 0;
          const isFirstEver = nextWords.length === 0;
          nextWords.push({
            id: createEntityId('rw'),
            text: tokens[ti],
            side: nextWords[0]?.side ?? firstCluster.side,
            spaceBefore: !isFirstEver && !(isFirstToken && firstCluster.newlineBefore),
            newlineBefore: !isFirstEver && isFirstToken && firstCluster.newlineBefore,
            fadeStartAt: nowMs + (reduced ? 0 : 80 + ti * 90),
            durationMs: reduced ? 0 : 480,
            strokes: isFirstToken ? wordStrokes : [],
          });
        }

        const remainingStrokes = strokesRef.current.filter(
          (s) => !wordStrokeIds.has(s.id),
        );
        strokesRef.current = remainingStrokes;
        setActiveStrokes(remainingStrokes);
        enqueueDissolvingStrokes(wordStrokes);

        if (rewrittenWordsRef.current.length === 0) {
          draftEntryIdRef.current = createEntityId('u');
        }
        rewrittenWordsRef.current = nextWords;
        setRewrittenWords(nextWords);
        syncCursiveDraftDisplay(nextWords);

        const updatedClusters = clusterStrokesIntoLetters(remainingStrokes);
        setRecognizedPhrase(combineDraftAndClusters(nextWords, updatedClusters));
        changed = true;
      }

      return changed;
    },
    [
      assemblePhraseFromClusters,
      combineDraftAndClusters,
      enqueueDissolvingStrokes,
      recognizeWordGroup,
      settings.environment.reducedMotion,
      syncCursiveDraftDisplay,
    ],
  );

  const evaluatePhraseCompletion = useCallback(async () => {
    clearAutoOfferTimer();
    const evalEpoch = recognitionEpochRef.current;

    if (
      isGeneratingRef.current ||
      activeStrokeIdRef.current !== null ||
      writingToolRef.current !== 'pen'
    ) {
      return;
    }

    const currentWords = rewrittenWordsRef.current;
    const rawStrokes = strokesRef.current;

    // Wait while raw strokes still belong to an un-rewritten word unless everything is illegible
    if (rawStrokes.length > 0) {
      const clusters = clusterStrokesIntoLetters(rawStrokes);
      const allDone =
        clusters.length > 0 &&
        clusters.every((c) => letterCacheRef.current.get(c.signature)?.status === 'done');
      if (!allDone) return;

      const anyTransientErr = clusters.some(
        (c) => letterCacheRef.current.get(c.signature)?.transientError,
      );
      const assembledRaw = assemblePhraseFromClusters(clusters);
      const rawAlnumLen = assembledRaw.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').length;

      // Only if the entire page consists of indecipherable marks, allow illegible fallback after pause
      if (
        currentWords.length === 0 &&
        rawAlnumLen === 0 &&
        !anyTransientErr &&
        autoOfferEnabledRef.current
      ) {
        const deadline = performance.now() + 1100;
        setAutoOfferSecondsLeft(2);
        autoOfferIntervalRef.current = window.setInterval(() => {
          if (
            recognitionEpochRef.current !== evalEpoch ||
            !autoOfferEnabledRef.current ||
            isGeneratingRef.current ||
            activeStrokeIdRef.current !== null ||
            writingToolRef.current !== 'pen'
          ) {
            clearAutoOfferTimer();
            return;
          }
          const remainingMs = deadline - performance.now();
          if (remainingMs <= 0) {
            clearAutoOfferTimer();
            void submitHandwrittenRef.current();
          } else {
            setAutoOfferSecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)));
          }
        }, 200);
      }
      return;
    }

    if (currentWords.length === 0) {
      setIsPhraseIncomplete(false);
      return;
    }

    const phrase = buildDraftFromWords(currentWords).text.trim();
    const words = phrase.split(/\s+/).filter(Boolean);
    const alnumLen = phrase.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').length;

    // Fast gate: never respond to a single unpunctuated word or <2 chars
    if (alnumLen < 2 || (words.length < 2 && !/[.?!]$/.test(phrase))) {
      setIsPhraseIncomplete(true);
      return;
    }

    let isComplete = /[.?!]$/.test(phrase);
    if (!isComplete) {
      const incompleteTail =
        /\b(a|an|the|my|your|his|her|their|our|this|that|to|of|in|on|at|for|with|from|and|or|but|if|when|is|are|was|were|am|be|have|has|had|do|does|did|will|would|can|could)$/i;
      const obvComplete =
        /^(hello|hi|hey|greetings|good\s+(morning|evening|night)|who\s+are\s+you|what\s+is\s+your\s+name|how\s+are\s+you|tell\s+me\s+a\s+\w+|my\s+name\s+is\s+[a-zA-Z]{2,}|i\s+am\s+[a-zA-Z]{2,})/i;
      if (obvComplete.test(phrase) && !incompleteTail.test(phrase)) {
        isComplete = true;
      }
    }
    if (!isComplete) {
      try {
        const res = await fetch('/api/diary/check-phrase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: phrase }),
        });
        if (recognitionEpochRef.current !== evalEpoch) return;
        if (res.ok) {
          const data = (await res.json()) as { isCompletePhrase?: boolean };
          isComplete = Boolean(data.isCompletePhrase);
        }
      } catch {
        // Fallback if network check fails
        isComplete = words.length >= 2 && alnumLen >= 6;
      }
    }

    if (
      recognitionEpochRef.current !== evalEpoch ||
      isGeneratingRef.current ||
      activeStrokeIdRef.current !== null ||
      strokesRef.current.length > 0
    ) {
      return;
    }

    if (!isComplete) {
      setIsPhraseIncomplete(true);
      return;
    }

    setIsPhraseIncomplete(false);
    if (!autoOfferEnabledRef.current) return;

    const delayMs = 300;
    const deadline = performance.now() + delayMs;
    setAutoOfferSecondsLeft(1);

    autoOfferIntervalRef.current = window.setInterval(() => {
      if (
        recognitionEpochRef.current !== evalEpoch ||
        !autoOfferEnabledRef.current ||
        rewrittenWordsRef.current.length === 0 ||
        strokesRef.current.length > 0 ||
        isGeneratingRef.current ||
        activeStrokeIdRef.current !== null ||
        writingToolRef.current !== 'pen'
      ) {
        clearAutoOfferTimer();
        return;
      }

      const remainingMs = deadline - performance.now();
      if (remainingMs <= 0) {
        clearAutoOfferTimer();
        void submitHandwrittenRef.current();
      } else {
        setAutoOfferSecondsLeft(Math.max(1, Math.ceil(remainingMs / 1000)));
      }
    }, 180);
  }, [assemblePhraseFromClusters, clearAutoOfferTimer]);

  const recognizeSingleCluster = useCallback(
    async (cluster: LetterCluster, previousContext: string) => {
      const dataUrl = renderLetterClusterForRecognition(cluster);
      if (!dataUrl) {
        letterCacheRef.current.set(cluster.signature, {
          status: 'done',
          text: '',
          isIllegible: true,
        });
        return;
      }

      try {
        const res = await fetch('/api/diary/recognize-letter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: dataUrl,
            previousContext: previousContext.slice(-40),
          }),
        });
        if (!res.ok) {
          letterCacheRef.current.set(cluster.signature, {
            status: 'done',
            text: '',
            isIllegible: true,
            transientError: true,
          });
          return;
        }
        const data = (await res.json()) as {
          text?: string;
          isIllegible?: boolean;
        };
        const text = (data.text || '').trim();
        const isIllegible = Boolean(data.isIllegible) || !text;
        letterCacheRef.current.set(cluster.signature, {
          status: 'done',
          text: isIllegible ? '' : text,
          isIllegible,
          transientError: false,
        });
      } catch {
        letterCacheRef.current.set(cluster.signature, {
          status: 'done',
          text: '',
          isIllegible: true,
          transientError: true,
        });
      }
    },
    [],
  );

  const runLetterRecognitionQueue = useCallback(() => {
    if (recognizeWorkerPromiseRef.current) return recognizeWorkerPromiseRef.current;

    const startEpoch = recognitionEpochRef.current;
    const worker = (async () => {
      try {
        while (recognitionEpochRef.current === startEpoch && !isGeneratingRef.current) {
          const clusters = clusterStrokesIntoLetters(strokesRef.current);
          if (clusters.length === 0) {
            setRecognizedPhrase(combineDraftAndClusters(rewrittenWordsRef.current, []));
            break;
          }

          setRecognizedPhrase(combineDraftAndClusters(rewrittenWordsRef.current, clusters));

          // Whenever a subsequent word has begun after a space/newline, rewrite finished prior word(s) immediately
          const wordGroups = groupClustersIntoWords(clusters);
          if (wordGroups.length > 1) {
            const didRewritePrior = await rewriteCompletedWords(false, startEpoch);
            if (recognitionEpochRef.current !== startEpoch) break;
            if (didRewritePrior) continue;
          }

          const activeId = activeStrokeIdRef.current;
          const pendingIndices: number[] = [];
          for (let i = 0; i < clusters.length; i++) {
            const c = clusters[i];
            const cached = letterCacheRef.current.get(c.signature);
            if (!cached || cached.status !== 'done') {
              const containsActiveStroke =
                activeId !== null && c.strokes.some((s) => s.id === activeId);
              if (!containsActiveStroke) {
                pendingIndices.push(i);
                if (pendingIndices.length >= 6) break;
              } else {
                break;
              }
            }
          }

          if (pendingIndices.length === 0) {
            break;
          }

          setIsRecognizingLetters(true);
          const precedingPhrase = combineDraftAndClusters(
            rewrittenWordsRef.current,
            clusters.slice(0, pendingIndices[0]),
          );
          for (const idx of pendingIndices) {
            letterCacheRef.current.set(clusters[idx].signature, {
              status: 'pending',
              text: '',
              isIllegible: false,
            });
          }

          await Promise.all(
            pendingIndices.map((idx) =>
              recognizeSingleCluster(clusters[idx], precedingPhrase),
            ),
          );

          if (recognitionEpochRef.current !== startEpoch) {
            break;
          }

          const updatedClusters = clusterStrokesIntoLetters(strokesRef.current);
          setRecognizedPhrase(
            combineDraftAndClusters(rewrittenWordsRef.current, updatedClusters),
          );
        }
      } finally {
        if (recognitionEpochRef.current === startEpoch) {
          await rewriteCompletedWords(false, startEpoch);
          const finalClusters = clusterStrokesIntoLetters(strokesRef.current);
          setRecognizedPhrase(
            combineDraftAndClusters(rewrittenWordsRef.current, finalClusters),
          );
          setIsRecognizingLetters(false);
        }
        recognizeWorkerPromiseRef.current = null;

        if (recognitionEpochRef.current === startEpoch && !isGeneratingRef.current) {
          clearWordRewriteTimer();
          if (strokesRef.current.length > 0 && activeStrokeIdRef.current === null) {
            const remainingClusters = clusterStrokesIntoLetters(strokesRef.current);
            const trailingRaw = assemblePhraseFromClusters(remainingClusters);
            const trailingLen = trailingRaw.replace(/\s+/g, '').length;
            const pauseMs = trailingLen >= 2 || remainingClusters.length >= 2 ? 380 : 550;

            wordRewriteTimerRef.current = window.setTimeout(() => {
              wordRewriteTimerRef.current = null;
              if (
                recognitionEpochRef.current !== startEpoch ||
                activeStrokeIdRef.current !== null ||
                isGeneratingRef.current
              ) {
                return;
              }
              void (async () => {
                await rewriteCompletedWords(true, startEpoch);
                if (recognitionEpochRef.current === startEpoch) {
                  setIsRecognizingLetters(false);
                  void evaluatePhraseCompletion();
                }
              })();
            }, pauseMs);
          } else {
            void evaluatePhraseCompletion();
          }
        }
      }
    })();

    recognizeWorkerPromiseRef.current = worker;
    return worker;
  }, [
    assemblePhraseFromClusters,
    clearWordRewriteTimer,
    combineDraftAndClusters,
    evaluatePhraseCompletion,
    recognizeSingleCluster,
    rewriteCompletedWords,
  ]);

  const scheduleLetterRecognition = useCallback(
    (delayMs = 120) => {
      clearLetterDebounce();
      clearWordRewriteTimer();
      clearAutoOfferTimer();
      setIsPhraseIncomplete(false);

      const clusters = clusterStrokesIntoLetters(strokesRef.current);
      if (clusters.length === 0 && rewrittenWordsRef.current.length === 0) {
        setRecognizedPhrase('');
        return;
      }

      setRecognizedPhrase(combineDraftAndClusters(rewrittenWordsRef.current, clusters));

      letterDebounceRef.current = window.setTimeout(() => {
        letterDebounceRef.current = null;
        void runLetterRecognitionQueue();
      }, delayMs);
    },
    [
      clearAutoOfferTimer,
      clearLetterDebounce,
      clearWordRewriteTimer,
      combineDraftAndClusters,
      runLetterRecognitionQueue,
    ],
  );

  useEffect(() => {
    if (writingTool !== 'pen' || !isDiaryOpen) {
      clearAutoOfferTimer();
      clearWordRewriteTimer();
    }
  }, [writingTool, isDiaryOpen, clearAutoOfferTimer, clearWordRewriteTimer]);

  useEffect(() => {
    return () => {
      clearAutoOfferTimer();
      clearLetterDebounce();
      clearWordRewriteTimer();
      if (settingsSaveTimer.current) {
        window.clearTimeout(settingsSaveTimer.current);
        settingsSaveTimer.current = null;
      }
    };
  }, [clearAutoOfferTimer, clearLetterDebounce, clearWordRewriteTimer]);

  const pages = useMemo(
    () =>
      paginateDiaryEntries(
        entries,
        settings.diaryAppearance,
        settings.typography,
        minPageCount,
      ),
    [entries, settings.diaryAppearance, settings.typography, minPageCount],
  );

  const totalSpreads = Math.max(1, Math.ceil(pages.length / 2));

  useEffect(() => {
    if (currentSpreadIndex >= totalSpreads) {
      setCurrentSpreadIndex(totalSpreads - 1);
    }
  }, [currentSpreadIndex, totalSpreads]);

  useEffect(() => {
    soundEngine.updateSettings(settings.sound, settings.environment.preset);
  }, [settings.sound, settings.environment.preset]);

  useEffect(() => {
    if (sessionMode !== 'guest' || entries.length === 0) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [sessionMode, entries.length]);

  // Auth listener & Firestore bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        setSessionMode('authenticated');
        setIsLoadingData(true);
        try {
          await ensureUserProfile();
          const [loadedSettings, loadedEntries, loadedMemories, loadedSummaries] =
            await Promise.all([
              loadUserSettings(firebaseUser.uid),
              loadUserEntries(firebaseUser.uid),
              loadUserMemories(firebaseUser.uid),
              loadUserSummaries(firebaseUser.uid),
            ]);

          setSettings(loadedSettings);
          setEntries(loadedEntries);
          setMemories(loadedMemories);
          setSummaries(loadedSummaries);

          const gEntries = guestStorage.loadEntries();
          if (gEntries.length > 0) {
            setGuestImportOffer({
              entries: gEntries,
              memories: guestStorage.loadMemories(),
              summaries: guestStorage.loadSummaries(),
              settings: guestStorage.loadSettings(),
            });
          }

          // Start cleanly on a fresh spread ready for enchanted writing
          rewrittenWordsRef.current = [];
          setRewrittenWords([]);
          setUserWordFadeSpans([]);
          setDissolvingBatches([]);
          setIsPhraseIncomplete(false);
          draftEntryIdRef.current = createEntityId('u');
          setVisibleUserEntry(null);
          setUserCursiveFadeIn(0);
          setUserCursiveDissolve(0);
          setVisibleTomEntry(null);
          setTomFadeIn(1);
          strokesRef.current = [];
          setActiveStrokes([]);
          setUndoStack([]);
          setRedoStack([]);
          setCurrentSpreadIndex(0);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to load diary from Firestore.',
          );
        } finally {
          setIsLoadingData(false);
        }
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (sessionMode !== 'welcome' && settings.hogwartsHouse === 'Unsorted') {
      setActiveDrawer('house');
    }
  }, [sessionMode, settings.hogwartsHouse]);

  const setIsDiaryOpen = useCallback((open: boolean) => {
    setIsDiaryOpenState(open);
    soundEngine.playDiaryOpen();
  }, []);

  const requestZoom = useCallback((factor: number) => {
    setZoomSignal({ id: Date.now() + Math.random(), factor });
  }, []);

  const updateSettings = useCallback(
    (updater: (prev: DiarySettings) => DiarySettings) => {
      setSettings((prev) => {
        const next = mergeSettingsWithDefaults(updater(prev));
        if (sessionMode === 'guest') {
          guestStorage.saveSettings(next);
        } else if (sessionMode === 'authenticated' && user) {
          if (settingsSaveTimer.current) window.clearTimeout(settingsSaveTimer.current);
          const uid = user.uid;
          settingsSaveTimer.current = window.setTimeout(() => {
            settingsSaveTimer.current = null;
            void saveUserSettings(uid, next).catch((err) => {
              const raw = err instanceof Error ? err.message : 'Unable to save diary settings.';
              let friendly = raw;
              try {
                const parsed = JSON.parse(raw) as { error?: string };
                if (parsed?.error) friendly = `Settings sync error: ${parsed.error}`;
              } catch {
                // Use raw message
              }
              setErrorMessage(friendly);
            });
          }, 450);
        }
        return next;
      });
    },
    [sessionMode, user],
  );

  const resetSettings = useCallback(() => {
    updateSettings(() => structuredClone(DEFAULT_SETTINGS));
  }, [updateSettings]);

  const enterGuestMode = useCallback(() => {
    resetLetterRecognitionState();
    const gEntries = guestStorage.loadEntries();
    const gMemories = guestStorage.loadMemories();
    const gSummaries = guestStorage.loadSummaries();
    const gSettings = guestStorage.loadSettings();
    setEntries(gEntries);
    setMemories(gMemories);
    setSummaries(gSummaries);
    setSettings(gSettings);
    rewrittenWordsRef.current = [];
    setRewrittenWords([]);
    setUserWordFadeSpans([]);
    setDissolvingBatches([]);
    draftEntryIdRef.current = createEntityId('u');
    setVisibleUserEntry(null);
    setUserCursiveFadeIn(0);
    setUserCursiveDissolve(0);
    setVisibleTomEntry(null);
    setTomFadeIn(1);
    strokesRef.current = [];
    setActiveStrokes([]);
    setUndoStack([]);
    setRedoStack([]);
    setSessionMode('guest');
    setCurrentSpreadIndex(0);
  }, [resetLetterRecognitionState]);

  const signInWithGoogle = useCallback(async () => {
    setErrorMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.',
      );
    }
  }, []);

  const signOutAccount = useCallback(async () => {
    resetLetterRecognitionState();
    if (settingsSaveTimer.current) {
      window.clearTimeout(settingsSaveTimer.current);
      settingsSaveTimer.current = null;
    }
    try {
      await signOut(auth);
      setUser(null);
      setEntries([]);
      setMemories([]);
      setSummaries([]);
      setSettings(structuredClone(DEFAULT_SETTINGS));
      rewrittenWordsRef.current = [];
      setRewrittenWords([]);
      setUserWordFadeSpans([]);
      setDissolvingBatches([]);
      draftEntryIdRef.current = createEntityId('u');
      strokesRef.current = [];
      setActiveStrokes([]);
      setUndoStack([]);
      setRedoStack([]);
      setVisibleUserEntry(null);
      setUserCursiveFadeIn(0);
      setUserCursiveDissolve(0);
      setVisibleTomEntry(null);
      setTomFadeIn(1);
      setArchivedViewPair(null);
      setIsDiaryOpenState(false);
      setActiveDrawer(null);
      setSessionMode('welcome');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign out cleanly.');
    }
  }, [resetLetterRecognitionState]);

  const clearGuestSession = useCallback(() => {
    resetLetterRecognitionState();
    guestStorage.clearAll();
    setEntries([]);
    setMemories([]);
    setSummaries([]);
    rewrittenWordsRef.current = [];
    setRewrittenWords([]);
    setUserWordFadeSpans([]);
    setDissolvingBatches([]);
    draftEntryIdRef.current = createEntityId('u');
    strokesRef.current = [];
    setActiveStrokes([]);
    setUndoStack([]);
    setRedoStack([]);
    setVisibleUserEntry(null);
    setUserCursiveFadeIn(0);
    setUserCursiveDissolve(0);
    setVisibleTomEntry(null);
    setTomFadeIn(1);
    setArchivedViewPair(null);
    setCurrentSpreadIndex(0);
    setMinPageCount(2);
    setLastContextSources([]);
  }, [resetLetterRecognitionState]);

  const confirmImportGuestDiary = useCallback(async () => {
    if (!user || !guestImportOffer) return;
    setIsLoadingData(true);
    try {
      await importGuestDiaryToFirestore(
        user.uid,
        guestImportOffer.entries,
        guestImportOffer.memories,
        guestImportOffer.summaries,
        guestImportOffer.settings,
      );
      guestStorage.clearAll();
      setGuestImportOffer(null);
      const [loadedEntries, loadedMemories, loadedSummaries] = await Promise.all([
        loadUserEntries(user.uid),
        loadUserMemories(user.uid),
        loadUserSummaries(user.uid),
      ]);
      setEntries(loadedEntries);
      setMemories(loadedMemories);
      setSummaries(loadedSummaries);
      setSettings(guestImportOffer.settings);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to import guest diary.');
    } finally {
      setIsLoadingData(false);
    }
  }, [user, guestImportOffer]);

  const dismissImportGuestDiary = useCallback(() => {
    setGuestImportOffer(null);
  }, []);

  const animatePreviousInkFadeOut = useCallback(() => {
    const hasUser = Boolean(visibleUserRef.current);
    const hasTom = Boolean(visibleTomRef.current);
    if ((!hasUser && !hasTom) || tomDissolvingRef.current) return;
    tomDissolvingRef.current = true;
    soundEngine.playInkShimmer();

    if (settings.environment.reducedMotion) {
      setUserCursiveDissolve(0);
      setUserCursiveFadeIn(0);
      setVisibleUserEntry(null);
      setTomDissolveProgress(0);
      setVisibleTomEntry(null);
      tomDissolvingRef.current = false;
      return;
    }

    const start = performance.now();
    const duration = 780;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      if (hasUser && rewrittenWordsRef.current.length === 0) setUserCursiveDissolve(t);
      if (hasTom) setTomDissolveProgress(t);
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        if (rewrittenWordsRef.current.length === 0) {
          setVisibleUserEntry(null);
          setUserCursiveFadeIn(0);
        }
        setUserCursiveDissolve(0);
        setVisibleTomEntry(null);
        setTomDissolveProgress(0);
        tomDissolvingRef.current = false;
      }
    };
    requestAnimationFrame(step);
  }, [settings.environment.reducedMotion]);

  const animateUserDissolve = useCallback((): Promise<void> => {
    if (settings.environment.reducedMotion) {
      setUserDissolveProgress(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      const duration = 760;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        setUserDissolveProgress(t);
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }, [settings.environment.reducedMotion]);

  const animateUserCursiveFadeIn = useCallback((): Promise<void> => {
    if (settings.environment.reducedMotion) {
      setUserCursiveFadeIn(1);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      const duration = 900;
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        setUserCursiveFadeIn(t);
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          setUserCursiveFadeIn(1);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }, [settings.environment.reducedMotion]);

  // Freehand stroke handlers
  const startStroke = useCallback(
    (side: 'left' | 'right', x: number, y: number, pressure: number) => {
      if (isGenerating) return;
      clearAutoOfferTimer();
      clearLetterDebounce();
      clearWordRewriteTimer();
      setIsPhraseIncomplete(false);
      if (archivedViewPair) setArchivedViewPair(null);
      if (uncertainReview) setUncertainReview(null);

      // Fade out previous completed spread ONLY when starting a brand-new turn (Tom has replied
      // or there is stale non-draft cursive without active rewritten words). Keep active draft words visible!
      const hasCompletedTurn = visibleTomRef.current !== null;
      const hasStaleUserCursive =
        visibleUserRef.current !== null && rewrittenWordsRef.current.length === 0;
      if ((hasCompletedTurn || hasStaleUserCursive) && !tomDissolvingRef.current) {
        rewrittenWordsRef.current = [];
        setRewrittenWords([]);
        setUserWordFadeSpans([]);
        draftEntryIdRef.current = createEntityId('u');
        animatePreviousInkFadeOut();
      }

      const id = createEntityId('st');
      activeStrokeIdRef.current = id;
      strokeOriginTimestampRef.current = performance.now();

      const pageNum =
        side === 'left' ? currentSpreadIndex * 2 + 1 : currentSpreadIndex * 2 + 2;

      const newStroke: HandwritingStroke = {
        id,
        pageNumber: pageNum,
        side,
        color: settings.writingPen.inkColor,
        width: settings.writingPen.strokeWidth,
        opacity: settings.writingPen.inkOpacity,
        points: [{ x, y, p: pressure, t: 0 }],
        createdAt: Date.now(),
      };

      setUndoStack((prev) => [
        ...prev.slice(-24),
        { strokes: strokesRef.current, rewrittenWords: rewrittenWordsRef.current },
      ]);
      setRedoStack([]);
      const next = [...strokesRef.current, newStroke];
      strokesRef.current = next;
      setActiveStrokes(next);
      soundEngine.playQuillScratch();
    },
    [
      clearAutoOfferTimer,
      clearLetterDebounce,
      clearWordRewriteTimer,
      isGenerating,
      archivedViewPair,
      uncertainReview,
      animatePreviousInkFadeOut,
      currentSpreadIndex,
      settings.writingPen.inkColor,
      settings.writingPen.strokeWidth,
      settings.writingPen.inkOpacity,
    ],
  );

  const appendStrokePoint = useCallback(
    (side: 'left' | 'right', x: number, y: number, pressure: number) => {
      const strokeId = activeStrokeIdRef.current;
      if (!strokeId) return;

      const current = strokesRef.current;
      const idx = current.findIndex((s) => s.id === strokeId);
      if (idx === -1) return;

      const target = current[idx];
      if (target.side !== side) return;
      const lastPt = target.points[target.points.length - 1];
      if (lastPt && Math.hypot(x - lastPt.x, y - lastPt.y) < 0.0018) {
        return;
      }

      const now = performance.now();
      const updatedStroke: HandwritingStroke = {
        ...target,
        points: [
          ...target.points,
          { x, y, p: pressure, t: Math.round(now - strokeOriginTimestampRef.current) },
        ],
      };

      const next = [...current];
      next[idx] = updatedStroke;
      strokesRef.current = next;
      setActiveStrokes(next);

      if (now - lastSoundTickRef.current > 110) {
        lastSoundTickRef.current = now;
        soundEngine.playQuillScratch();
      }
    },
    [],
  );

  const endStroke = useCallback(() => {
    activeStrokeIdRef.current = null;
    scheduleLetterRecognition(240);
  }, [scheduleLetterRecognition]);

  const eraseAtPoint = useCallback(
    (side: 'left' | 'right', x: number, y: number) => {
      clearAutoOfferTimer();
      clearWordRewriteTimer();
      const hitId = findStrokeIdAtPoint(strokesRef.current, side, x, y, 0.028);
      if (!hitId) return;
      setUndoStack((prev) => [
        ...prev.slice(-24),
        { strokes: strokesRef.current, rewrittenWords: rewrittenWordsRef.current },
      ]);
      setRedoStack([]);
      const next = strokesRef.current.filter((s) => s.id !== hitId);
      strokesRef.current = next;
      setActiveStrokes(next);
      scheduleLetterRecognition(180);
    },
    [clearAutoOfferTimer, clearWordRewriteTimer, scheduleLetterRecognition],
  );

  const undoStroke = useCallback(() => {
    clearAutoOfferTimer();
    clearWordRewriteTimer();
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setRedoStack((r) => [
      ...r,
      { strokes: strokesRef.current, rewrittenWords: rewrittenWordsRef.current },
    ]);
    setUndoStack((u) => u.slice(0, -1));
    strokesRef.current = prevSnapshot.strokes;
    setActiveStrokes(prevSnapshot.strokes);
    rewrittenWordsRef.current = prevSnapshot.rewrittenWords;
    setRewrittenWords(prevSnapshot.rewrittenWords);
    syncCursiveDraftDisplay(prevSnapshot.rewrittenWords);
    scheduleLetterRecognition(140);
  }, [
    undoStack,
    clearAutoOfferTimer,
    clearWordRewriteTimer,
    syncCursiveDraftDisplay,
    scheduleLetterRecognition,
  ]);

  const redoStroke = useCallback(() => {
    clearAutoOfferTimer();
    clearWordRewriteTimer();
    if (redoStack.length === 0) return;
    const nextSnapshot = redoStack[redoStack.length - 1];
    setUndoStack((u) => [
      ...u,
      { strokes: strokesRef.current, rewrittenWords: rewrittenWordsRef.current },
    ]);
    setRedoStack((r) => r.slice(0, -1));
    strokesRef.current = nextSnapshot.strokes;
    setActiveStrokes(nextSnapshot.strokes);
    rewrittenWordsRef.current = nextSnapshot.rewrittenWords;
    setRewrittenWords(nextSnapshot.rewrittenWords);
    syncCursiveDraftDisplay(nextSnapshot.rewrittenWords);
    scheduleLetterRecognition(140);
  }, [
    redoStack,
    clearAutoOfferTimer,
    clearWordRewriteTimer,
    syncCursiveDraftDisplay,
    scheduleLetterRecognition,
  ]);

  const clearCurrentPage = useCallback(() => {
    const prevStrokes = strokesRef.current;
    const prevWords = rewrittenWordsRef.current;
    if (prevStrokes.length > 0 || prevWords.length > 0) {
      setUndoStack((u) => [
        ...u.slice(-24),
        { strokes: prevStrokes, rewrittenWords: prevWords },
      ]);
      setRedoStack([]);
    }
    resetLetterRecognitionState();
    rewrittenWordsRef.current = [];
    setRewrittenWords([]);
    setUserWordFadeSpans([]);
    setDissolvingBatches([]);
    draftEntryIdRef.current = createEntityId('u');

    if (visibleUserRef.current || visibleTomRef.current) {
      animatePreviousInkFadeOut();
    }
    if (prevStrokes.length === 0) return;
    void animateUserDissolve().then(() => {
      if (strokesRef.current === prevStrokes) {
        strokesRef.current = [];
        setActiveStrokes([]);
      }
      setUserDissolveProgress(0);
    });
  }, [resetLetterRecognitionState, animatePreviousInkFadeOut, animateUserDissolve]);

  const goToNextSpread = useCallback(() => {
    clearAutoOfferTimer();
    setArchivedViewPair(null);
    setCurrentSpreadIndex((prev) => {
      if (prev < totalSpreads - 1) {
        soundEngine.playPageTurn();
        setTurnSignal({ id: Date.now(), direction: 'next' });
        return prev + 1;
      }
      return prev;
    });
  }, [totalSpreads, clearAutoOfferTimer]);

  const goToPrevSpread = useCallback(() => {
    clearAutoOfferTimer();
    setArchivedViewPair(null);
    setCurrentSpreadIndex((prev) => {
      if (prev > 0) {
        soundEngine.playPageTurn();
        setTurnSignal({ id: Date.now(), direction: 'prev' });
        return prev - 1;
      }
      return prev;
    });
  }, [clearAutoOfferTimer]);

  const createNewPage = useCallback(() => {
    resetLetterRecognitionState();
    soundEngine.playPageTurn();
    setArchivedViewPair(null);
    rewrittenWordsRef.current = [];
    setRewrittenWords([]);
    setUserWordFadeSpans([]);
    setDissolvingBatches([]);
    draftEntryIdRef.current = createEntityId('u');
    setVisibleUserEntry(null);
    setUserCursiveFadeIn(0);
    setUserCursiveDissolve(0);
    setVisibleTomEntry(null);
    setTomFadeIn(1);
    strokesRef.current = [];
    setActiveStrokes([]);
    setUndoStack([]);
    setRedoStack([]);
    setMinPageCount((prev) => Math.max(prev, pages.length) + 2);
    setCurrentSpreadIndex(totalSpreads);
    setTurnSignal({ id: Date.now(), direction: 'next' });
  }, [pages.length, totalSpreads, resetLetterRecognitionState]);

  const viewArchivedExchange = useCallback(
    (entry: DiaryEntry) => {
      const sorted = [...entries].sort((a, b) => a.displayTimestamp - b.displayTimestamp);
      const idx = sorted.findIndex((e) => e.id === entry.id);
      let userEntry: DiaryEntry | null = null;
      let tomEntry: DiaryEntry | null = null;

      if (entry.author === 'user') {
        userEntry = entry;
        if (idx >= 0 && sorted[idx + 1]?.author === 'tom') {
          tomEntry = sorted[idx + 1];
        }
      } else {
        tomEntry = entry;
        if (idx > 0 && sorted[idx - 1]?.author === 'user') {
          userEntry = sorted[idx - 1];
        }
      }

      const spread = Math.max(0, Math.floor((entry.pageNumber - 1) / 2));
      setCurrentSpreadIndex(spread);
      setArchivedViewPair({ userEntry, tomEntry, pageNumber: entry.pageNumber });
      setIsDiaryOpenState(true);
      setActiveDrawer(null);
      soundEngine.playPageTurn();
    },
    [entries],
  );

  const returnToLiveParchment = useCallback(() => {
    setArchivedViewPair(null);
    soundEngine.playPageTurn();
  }, []);

  const jumpToPage = useCallback(
    (pageNumber: number) => {
      const target = entries.find((e) => e.pageNumber === pageNumber);
      if (target) {
        viewArchivedExchange(target);
      } else {
        const spread = Math.max(0, Math.floor((pageNumber - 1) / 2));
        setCurrentSpreadIndex(spread);
        setIsDiaryOpenState(true);
        setActiveDrawer(null);
      }
    },
    [entries, viewArchivedExchange],
  );

  const stopInkAnimator = useCallback(() => {
    if (animTimerRef.current) {
      cancelAnimationFrame(animTimerRef.current);
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, []);

  const skipInkAnimation = useCallback(() => {
    stopInkAnimator();
    setAnimatingEntryId(null);
    setRevealCharCount(Infinity);
    setTomFadeIn(1);
    setGenerationPhase('idle');
  }, [stopInkAnimator]);

  // Continuous smooth cursive fade-in materialisation
  const startProgressiveInkReveal = useCallback(
    (entryId: string, getText: () => string) => {
      stopInkAnimator();
      setAnimatingEntryId(entryId);
      setRevealCharCount(0);
      setTomFadeIn(0);
      setGenerationPhase('writing');
      soundEngine.playInkShimmer();

      let revealCursor = 0;
      const startTime = performance.now();
      let lastTime = startTime;
      const FADE_PAD = 11;

      const stepFrame = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        const fullText = getText();
        const targetLen = fullText.length;
        const speedFactor = settings.typography.writingSpeed || 1.15;

        if (settings.environment.reducedMotion) {
          setTomFadeIn(1);
          setRevealCharCount(Infinity);
          setAnimatingEntryId(null);
          setGenerationPhase('idle');
          return;
        }

        const fadeInProgress = Math.min(1, (now - startTime) / 420);
        setTomFadeIn(fadeInProgress);

        const maxReveal = targetLen > 0 ? targetLen + FADE_PAD : 0;
        if (revealCursor < maxReveal) {
          const chIdx = Math.min(Math.max(0, targetLen - 1), Math.floor(revealCursor));
          const ch = fullText[chIdx] || '';
          let rate = 38 * speedFactor;
          if (ch === '.' || ch === '?' || ch === '!' || ch === '—') {
            rate = 16 * speedFactor;
          } else if (ch === ',' || ch === ';' || ch === '\n') {
            rate = 22 * speedFactor;
          }

          revealCursor = Math.min(maxReveal, revealCursor + rate * dt);
          setRevealCharCount(revealCursor);

          if (now - lastSoundTickRef.current > 125 && Math.random() < 0.35) {
            lastSoundTickRef.current = now;
            soundEngine.playQuillScratch();
          }
          animTimerRef.current = requestAnimationFrame(stepFrame);
        } else if (!abortRef.current && targetLen > 0) {
          setTomFadeIn(1);
          setAnimatingEntryId(null);
          setRevealCharCount(Infinity);
          setGenerationPhase('idle');
        } else {
          animTimerRef.current = requestAnimationFrame(stepFrame);
        }
      };

      animTimerRef.current = requestAnimationFrame(stepFrame);
    },
    [settings.typography.writingSpeed, settings.environment.reducedMotion, stopInkAnimator],
  );

  const persistEntry = useCallback(
    async (entry: DiaryEntry) => {
      if (sessionMode === 'authenticated' && user) {
        try {
          await saveEntryToFirestore(user.uid, entry);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to save diary page to cloud archive.',
          );
        }
      }
    },
    [sessionMode, user],
  );

  const streamReplyFromDiary = useCallback(
    async (params: {
      userMessage: string;
      replySide: 'left' | 'right';
      activePageNumber: number;
      ownerId: string;
      illegibleHandwriting: boolean;
      userEntryIdForMemory?: string;
      updatedEntriesForSummary?: DiaryEntry[];
      ctxOverride?: ReturnType<typeof retrieveRelevantContext>;
    }) => {
      const {
        userMessage,
        replySide,
        activePageNumber,
        ownerId,
        illegibleHandwriting,
        userEntryIdForMemory,
        updatedEntriesForSummary,
        ctxOverride,
      } = params;

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const ctx =
          ctxOverride ??
          retrieveRelevantContext({
            queryText: userMessage,
            queryEmbedding: [],
            allEntries: entries,
            allMemories: memories,
            allSummaries: summaries,
            longTermMemoryEnabled: settings.personality.longTermMemoryEnabled,
          });
        if (!illegibleHandwriting) {
          setLastContextSources(ctx.retrievedEntries);
        }

        const tomEntryId = createEntityId('t');
        let streamedText = '';
        targetRevealLenRef.current = 0;

        const res = await fetch('/api/diary/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            userMessage,
            illegibleHandwriting,
            recentMessages: ctx.recentMessages.map((e) => ({
              author: e.author,
              content: e.content,
              pageNumber: e.pageNumber,
              displayTimestamp: e.displayTimestamp,
            })),
            retrievedEntries: ctx.retrievedEntries.map((r) => ({
              pageNumber: r.pageNumber,
              author: r.author,
              content: r.excerpt,
              displayTimestamp: Date.now(),
            })),
            memories: ctx.relevantMemories.map((m) => ({
              category: m.category,
              content: m.content,
              importance: m.importance,
            })),
            summaries: ctx.relevantSummaries.map((s) => ({
              summary: s.summary,
              topics: s.topics,
            })),
            personality: settings.personality,
            hogwartsHouse: settings.hogwartsHouse,
            wandWood: settings.wandWood,
            wandCore: settings.wandCore,
            wandPerk: settings.wandPerk,
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error(`Diary connection error (${res.status})`);
        }

        const tomPageNum = replySide === 'right' ? activePageNumber + 1 : activePageNumber;
        const tomEntryBase: DiaryEntry = {
          id: tomEntryId,
          ownerId,
          author: 'tom',
          content: '',
          pageNumber: tomPageNum,
          spreadIndex: currentSpreadIndex,
          inkColor: settings.typography.tomInkColor,
          fontFamily: settings.typography.tomFont,
          wordCount: 0,
          displayTimestamp: Date.now(),
        };

        setTomDissolveProgress(0);
        setTomFadeIn(0);
        setVisibleTomEntry(tomEntryBase);
        startProgressiveInkReveal(tomEntryId, () => streamedText);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let finalReaction = { candleFlicker: false, pageTremor: false };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;
            const evt = JSON.parse(jsonStr) as {
              type: 'chunk' | 'done' | 'error';
              text?: string;
              fullText?: string;
              error?: string;
              reaction?: { candleFlicker: boolean; pageTremor: boolean };
            };

            if (evt.type === 'chunk' && evt.text) {
              streamedText += evt.text;
              targetRevealLenRef.current = streamedText.length;
              setVisibleTomEntry((prev) =>
                prev && prev.id === tomEntryId
                  ? { ...prev, content: streamedText, wordCount: countWords(streamedText) }
                  : prev,
              );
            } else if (evt.type === 'done') {
              if (evt.fullText) streamedText = evt.fullText;
              if (evt.reaction) finalReaction = evt.reaction;
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'Tom Riddle declined to answer.');
            }
          }
        }

        const finalText = streamedText.trim();
        abortRef.current = null;

        if (!finalText) {
          setVisibleTomEntry(null);
          skipInkAnimation();
        } else {
          if (finalReaction.candleFlicker || finalReaction.pageTremor) {
            setReactionSignal({
              id: Date.now(),
              candleFlicker: finalReaction.candleFlicker,
              pageTremor: finalReaction.pageTremor,
            });
          }

          const completedTomEntry: DiaryEntry = {
            ...tomEntryBase,
            content: finalText,
            wordCount: countWords(finalText),
          };

          setVisibleTomEntry(completedTomEntry);

          if (!illegibleHandwriting) {
            setEntries((prev) => {
              const nextList = [...prev, completedTomEntry];
              if (sessionMode === 'guest') guestStorage.saveEntries(nextList);
              return nextList;
            });
            void fetchEmbedding(finalText)
              .then((tomEmbedding) => {
                const enriched: DiaryEntry =
                  tomEmbedding.length > 0
                    ? { ...completedTomEntry, embedding: tomEmbedding }
                    : completedTomEntry;
                if (tomEmbedding.length > 0) {
                  setEntries((prev) => {
                    const next = prev.map((e) => (e.id === tomEntryId ? enriched : e));
                    if (sessionMode === 'guest') guestStorage.saveEntries(next);
                    return next;
                  });
                }
                void persistEntry(enriched);
              })
              .catch(() => {
                void persistEntry(completedTomEntry);
              });
          }

          if (
            !illegibleHandwriting &&
            settings.personality.longTermMemoryEnabled &&
            updatedEntriesForSummary &&
            userEntryIdForMemory
          ) {
            const olderToSummarize =
              updatedEntriesForSummary.length >= 10 &&
              updatedEntriesForSummary.length % 6 === 0
                ? updatedEntriesForSummary.slice(-10, -4).map((e) => ({
                    author: e.author,
                    content: e.content,
                    pageNumber: e.pageNumber,
                    displayTimestamp: e.displayTimestamp,
                  }))
                : [];

            void fetch('/api/diary/analyze-memory', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                userMessage,
                tomResponse: finalText,
                existingMemories: memories.map((m) => ({
                  category: m.category,
                  content: m.content,
                })),
                olderEntriesForSummary: olderToSummarize,
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then(
                async (
                  analysis: {
                    newMemories?: Array<{
                      category: MemoryCategory;
                      content: string;
                      importance: number;
                    }>;
                    updatedSummary?: {
                      shouldCreate: boolean;
                      summary: string;
                      topics: string[];
                    };
                  } | null,
                ) => {
                  if (!analysis) return;

                  if (analysis.newMemories && analysis.newMemories.length > 0) {
                    const created: DiaryMemory[] = [];
                    for (const m of analysis.newMemories) {
                      const emb = await fetchEmbedding(m.content);
                      const memObj: DiaryMemory = {
                        id: createEntityId('mem'),
                        ownerId,
                        category: m.category,
                        content: m.content,
                        importance: m.importance ?? 6,
                        sourceEntryId: userEntryIdForMemory,
                        ...(emb.length > 0 ? { embedding: emb } : {}),
                      };
                      created.push(memObj);
                      if (sessionMode === 'authenticated' && user) {
                        await saveMemoryToFirestore(user.uid, memObj);
                      }
                    }
                    setMemories((prev) => {
                      const merged = [...prev, ...created];
                      if (sessionMode === 'guest') guestStorage.saveMemories(merged);
                      return merged;
                    });
                  }

                  if (
                    analysis.updatedSummary?.shouldCreate &&
                    analysis.updatedSummary.summary
                  ) {
                    const sumObj: ConversationSummary = {
                      id: createEntityId('sum'),
                      ownerId,
                      summary: analysis.updatedSummary.summary,
                      entryCount: updatedEntriesForSummary.length,
                      topics: analysis.updatedSummary.topics ?? [],
                    };
                    if (sessionMode === 'authenticated' && user) {
                      await saveSummaryToFirestore(user.uid, sumObj);
                    }
                    setSummaries((prev) => {
                      const merged = [...prev, sumObj];
                      if (sessionMode === 'guest') guestStorage.saveSummaries(merged);
                      return merged;
                    });
                  }
                },
              )
              .catch(() => {
                // Non-critical background memory update
              });
          }
        }
      } catch (err) {
        abortRef.current = null;
        skipInkAnimation();
        if ((err as Error).name === 'AbortError') {
          setGenerationPhase('idle');
        } else {
          setErrorMessage(
            err instanceof Error ? err.message : 'The diary could not be reached.',
          );
          setGenerationPhase('idle');
        }
      } finally {
        setIsGenerating(false);
      }
    },
    [
      currentSpreadIndex,
      entries,
      memories,
      persistEntry,
      sessionMode,
      settings.personality,
      settings.typography.tomFont,
      settings.typography.tomInkColor,
      skipInkAnimation,
      startProgressiveInkReveal,
      summaries,
      user,
    ],
  );

  const proceedAfterRecognition = useCallback(
    async (
      recognisedText: string,
      submittedStrokes: HandwritingStroke[],
      draftSpans?: RewrittenWordFadeSpan[],
    ) => {
      const content = recognisedText.trim();
      if (!content) return;

      const hasDraftOverlay = Boolean(
        draftSpans && draftSpans.length > 0 && visibleUserRef.current,
      );

      setErrorMessage(null);
      setIsGenerating(true);
      setIsInterpreting(false);
      setUncertainReview(null);
      resetLetterRecognitionState();
      lastSubmissionRef.current = { text: content, strokes: submittedStrokes };

      // Determine which page the user wrote on and place Tom's reply on the opposite page
      const firstDraftSide = rewrittenWordsRef.current[0]?.side;
      const hasLeft = submittedStrokes.some((s) => s.side === 'left');
      const hasRight = submittedStrokes.some((s) => s.side === 'right');
      const userSide: 'left' | 'right' =
        firstDraftSide ?? (hasRight && !hasLeft ? 'right' : 'left');
      const replySide: 'left' | 'right' = userSide === 'left' ? 'right' : 'left';
      setUserTargetSide(userSide);
      setTomTargetSide(replySide);
      setVisibleTomEntry(null);
      setTomDissolveProgress(0);

      // 1. Dissolve any remaining raw freehand strokes on the parchment
      if (strokesRef.current.length > 0) {
        soundEngine.playInkShimmer();
        await animateUserDissolve();
      }

      // Commit and clear draft buffers now that all words belong to this entry
      const userEntryId = hasDraftOverlay ? draftEntryIdRef.current : createEntityId('u');
      draftEntryIdRef.current = createEntityId('u');
      strokesRef.current = [];
      setActiveStrokes([]);
      rewrittenWordsRef.current = [];
      setRewrittenWords([]);
      setUndoStack([]);
      setRedoStack([]);
      setUserDissolveProgress(0);

      const ownerId = user?.uid ?? 'guest';
      const activePageNumber = Math.max(1, currentSpreadIndex * 2 + 1);
      const compressedStrokes =
        submittedStrokes.length > 0
          ? compressStrokesForStorage(submittedStrokes)
          : undefined;

      const userEntry: DiaryEntry = {
        id: userEntryId,
        ownerId,
        author: 'user',
        content,
        pageNumber: userSide === 'right' ? activePageNumber + 1 : activePageNumber,
        spreadIndex: currentSpreadIndex,
        inkColor: settings.writingPen.inkColor,
        fontFamily: settings.typography.userFont || 'Caveat',
        wordCount: countWords(content),
        displayTimestamp: Date.now(),
        ...(compressedStrokes ? { strokes: compressedStrokes } : {}),
      };

      // 2. Display user's rewritten cursive (keep settled word-by-word prefix intact if already visible)
      setGenerationPhase('rewriting');
      setUserCursiveDissolve(0);
      if (hasDraftOverlay && draftSpans) {
        setUserWordFadeSpans(draftSpans);
        setUserCursiveFadeIn(1);
        setVisibleUserEntry(userEntry);
      } else {
        setUserWordFadeSpans([]);
        setUserCursiveFadeIn(0);
        setVisibleUserEntry(userEntry);
        soundEngine.playInkShimmer();
        void animateUserCursiveFadeIn();
      }

      setGenerationPhase('pondering');

      const updatedWithUser = [...entries, userEntry];
      setEntries(updatedWithUser);
      if (sessionMode === 'guest') {
        guestStorage.saveEntries(updatedWithUser);
      }

      // Compute context immediately with keyword/recency scoring and persist embedding asynchronously
      const ctx = retrieveRelevantContext({
        queryText: content,
        queryEmbedding: [],
        allEntries: entries,
        allMemories: memories,
        allSummaries: summaries,
        longTermMemoryEnabled: settings.personality.longTermMemoryEnabled,
      });

      void fetchEmbedding(content)
        .then((queryEmbedding) => {
          const entryToPersist: DiaryEntry =
            queryEmbedding.length > 0 ? { ...userEntry, embedding: queryEmbedding } : userEntry;
          if (queryEmbedding.length > 0) {
            setEntries((prev) => {
              const next = prev.map((e) => (e.id === userEntryId ? entryToPersist : e));
              if (sessionMode === 'guest') guestStorage.saveEntries(next);
              return next;
            });
          }
          void persistEntry(entryToPersist);
        })
        .catch(() => {
          void persistEntry(userEntry);
        });

      await streamReplyFromDiary({
        userMessage: content,
        replySide,
        activePageNumber,
        ownerId,
        illegibleHandwriting: false,
        userEntryIdForMemory: userEntryId,
        updatedEntriesForSummary: updatedWithUser,
        ctxOverride: ctx,
      });
    },
    [
      animateUserCursiveFadeIn,
      animateUserDissolve,
      currentSpreadIndex,
      entries,
      memories,
      persistEntry,
      resetLetterRecognitionState,
      sessionMode,
      settings,
      streamReplyFromDiary,
      summaries,
      user,
    ],
  );

  const proceedWithIllegibleHandwriting = useCallback(
    async (submittedStrokes: HandwritingStroke[]) => {
      setErrorMessage(null);
      setIsGenerating(true);
      setIsInterpreting(false);
      setUncertainReview(null);
      resetLetterRecognitionState();

      const hasLeft = submittedStrokes.some((s) => s.side === 'left');
      const hasRight = submittedStrokes.some((s) => s.side === 'right');
      const userSide: 'left' | 'right' = hasRight && !hasLeft ? 'right' : 'left';
      const replySide: 'left' | 'right' = userSide === 'left' ? 'right' : 'left';
      setUserTargetSide(userSide);
      setTomTargetSide(replySide);
      rewrittenWordsRef.current = [];
      setRewrittenWords([]);
      setUserWordFadeSpans([]);
      setDissolvingBatches([]);
      draftEntryIdRef.current = createEntityId('u');
      setVisibleUserEntry(null);
      setUserCursiveFadeIn(0);
      setUserCursiveDissolve(0);
      setVisibleTomEntry(null);
      setTomDissolveProgress(0);

      // Smoothly fade out the unreadable strokes into the parchment
      if (submittedStrokes.length > 0) {
        soundEngine.playInkShimmer();
        await animateUserDissolve();
      }
      strokesRef.current = [];
      setActiveStrokes([]);
      setUndoStack([]);
      setRedoStack([]);
      setUserDissolveProgress(0);

      setGenerationPhase('pondering');
      if (!settings.environment.reducedMotion) {
        await new Promise((r) => setTimeout(r, 320));
      }

      const ownerId = user?.uid ?? 'guest';
      const activePageNumber = Math.max(1, currentSpreadIndex * 2 + 1);

      await streamReplyFromDiary({
        userMessage:
          '[The writer pressed ink onto the opposite page, but the handwriting faded or was too tangled to decipher.]',
        replySide,
        activePageNumber,
        ownerId,
        illegibleHandwriting: true,
      });
    },
    [
      animateUserDissolve,
      currentSpreadIndex,
      resetLetterRecognitionState,
      settings.environment.reducedMotion,
      streamReplyFromDiary,
      user,
    ],
  );

  const submitHandwrittenPage = useCallback(async () => {
    clearLetterDebounce();
    clearWordRewriteTimer();
    clearAutoOfferTimer();
    if (
      (strokesRef.current.length === 0 && rewrittenWordsRef.current.length === 0) ||
      isGeneratingRef.current
    ) {
      return;
    }

    isGeneratingRef.current = true;
    setErrorMessage(null);
    setArchivedViewPair(null);
    setIsGenerating(true);
    const hasRawTail = strokesRef.current.length > 0;
    setIsInterpreting(hasRawTail);
    setGenerationPhase(hasRawTail ? 'interpreting' : 'pondering');
    soundEngine.playInkShimmer();

    try {
      // Wait briefly if background letter recognition worker is finishing its current cluster
      if (recognizeWorkerPromiseRef.current) {
        await recognizeWorkerPromiseRef.current;
      }

      const latestWords = [...rewrittenWordsRef.current];
      const latestRemaining = structuredClone(strokesRef.current);
      const clusters = clusterStrokesIntoLetters(latestRemaining);
      const wordGroups = groupClustersIntoWords(clusters);

      // Recognize remaining raw word groups accurately via whole-word crops in reading order
      const draftPrefix = buildDraftFromWords(latestWords).text;
      const tailTokens: string[] = [];
      let ctxAccum = draftPrefix;
      for (const grp of wordGroups) {
        const res = await recognizeWordGroup(grp, ctxAccum);
        let wordTxt = !res.isIllegible && res.text ? res.text.trim() : '';
        if (!wordTxt) {
          wordTxt = assemblePhraseFromClusters(grp).trim();
        }
        if (wordTxt) {
          const isPurePunct = /^[.,?!:;'\u2019]+$/.test(wordTxt);
          const sep = ctxAccum
            ? grp[0].newlineBefore
              ? '\n'
              : isPurePunct
                ? ''
                : ' '
            : '';
          ctxAccum += `${sep}${wordTxt}`;
          tailTokens.push(`${tailTokens.length === 0 && !draftPrefix ? '' : sep}${wordTxt}`);
        }
      }

      const tailCombined = tailTokens.join('').trim();
      const cleaned = draftPrefix
        ? tailCombined
          ? `${draftPrefix}${/^[.,?!:;'\u2019]+$/.test(tailCombined) ? '' : ' '}${tailCombined}`
          : draftPrefix
        : tailCombined;

      const hasReadableChars = /[a-zA-Z0-9\u00C0-\u024F]/.test(cleaned);
      if (!cleaned || !hasReadableChars) {
        await proceedWithIllegibleHandwriting(latestRemaining);
        return;
      }

      const allSubmittedStrokes = [
        ...latestWords.flatMap((w) => w.strokes),
        ...latestRemaining,
      ];

      let combinedSpans: RewrittenWordFadeSpan[] | undefined;
      if (latestWords.length > 0) {
        const { text: prefixText, spans: settledSpans } = buildDraftFromWords(latestWords);
        combinedSpans = [...settledSpans];
        if (cleaned.length > prefixText.length) {
          const nowMs = performance.now();
          const sepLen = cleaned.slice(prefixText.length).startsWith(' ') ? 1 : 0;
          combinedSpans.push({
            startChar: prefixText.length + sepLen,
            endChar: cleaned.length,
            fadeStartAt: nowMs,
            durationMs: settings.environment.reducedMotion ? 0 : 480,
          });
        }
      }

      await proceedAfterRecognition(cleaned, allSubmittedStrokes, combinedSpans);
    } catch {
      const remaining = strokesRef.current;
      if (rewrittenWordsRef.current.length > 0) {
        const fallbackDraft = buildDraftFromWords(rewrittenWordsRef.current);
        await proceedAfterRecognition(
          fallbackDraft.text,
          rewrittenWordsRef.current.flatMap((w) => w.strokes),
          fallbackDraft.spans,
        );
      } else {
        await proceedWithIllegibleHandwriting(remaining);
      }
    }
  }, [
    assemblePhraseFromClusters,
    clearAutoOfferTimer,
    clearLetterDebounce,
    clearWordRewriteTimer,
    proceedAfterRecognition,
    proceedWithIllegibleHandwriting,
    recognizeWordGroup,
    settings.environment.reducedMotion,
  ]);

  submitHandwrittenRef.current = submitHandwrittenPage;

  const confirmUncertainReview = useCallback(
    async (resolvedText: string) => {
      const pending = pendingRecognitionRef.current;
      pendingRecognitionRef.current = null;
      setUncertainReview(null);
      const strokes = pending?.strokes ?? strokesRef.current;
      await proceedAfterRecognition(resolvedText, strokes);
    },
    [proceedAfterRecognition],
  );

  const dismissUncertainReview = useCallback(() => {
    pendingRecognitionRef.current = null;
    setUncertainReview(null);
  }, []);

  const cancelGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    skipInkAnimation();
    setIsInterpreting(false);
    setIsGenerating(false);
    setGenerationPhase('idle');
  }, [skipInkAnimation]);

  const regenerateLastResponse = useCallback(async () => {
    if (isGenerating || entries.length === 0) return;
    const sorted = [...entries].sort((a, b) => a.displayTimestamp - b.displayTimestamp);
    const last = sorted[sorted.length - 1];
    if (!last) return;

    let promptEntry = last;
    if (last.author === 'tom') {
      const previousUser = [...sorted].reverse().find((e) => e.author === 'user');
      if (!previousUser) return;
      promptEntry = previousUser;
      const trimmed = sorted.filter((e) => e.id !== last.id && e.id !== previousUser.id);
      setEntries(trimmed);
      if (sessionMode === 'guest') guestStorage.saveEntries(trimmed);
      if (sessionMode === 'authenticated' && user) {
        try {
          await deleteEntryFromFirestore(user.uid, last.id);
          await deleteEntryFromFirestore(user.uid, previousUser.id);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to update cloud archive.',
          );
        }
      }
    }
    await proceedAfterRecognition(promptEntry.content, []);
  }, [isGenerating, entries, sessionMode, user, proceedAfterRecognition]);

  const retryLastSubmission = useCallback(async () => {
    if (!lastSubmissionRef.current || isGenerating) return;
    await proceedAfterRecognition(
      lastSubmissionRef.current.text,
      lastSubmissionRef.current.strokes,
    );
  }, [isGenerating, proceedAfterRecognition]);

  const updateEntryContent = useCallback(
    async (entryId: string, newContent: string) => {
      const cleaned = newContent.trim();
      if (!cleaned) return;
      const existing = entries.find((e) => e.id === entryId);
      if (!existing) return;
      const target: DiaryEntry = {
        ...existing,
        content: cleaned,
        wordCount: countWords(cleaned),
      };
      setEntries((prev) => {
        const next = prev.map((e) => (e.id === entryId ? target : e));
        if (sessionMode === 'guest') guestStorage.saveEntries(next);
        return next;
      });
      if (sessionMode === 'authenticated' && user) {
        try {
          await saveEntryToFirestore(user.uid, target);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to save entry changes.',
          );
        }
      }
    },
    [entries, sessionMode, user],
  );

  const deleteEntry = useCallback(
    async (entryId: string) => {
      setEntries((prev) => {
        const next = prev.filter((e) => e.id !== entryId);
        if (sessionMode === 'guest') guestStorage.saveEntries(next);
        return next;
      });
      if (sessionMode === 'authenticated' && user) {
        try {
          await deleteEntryFromFirestore(user.uid, entryId);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to delete entry from archive.',
          );
        }
      }
    },
    [sessionMode, user],
  );

  const updateMemoryItem = useCallback(
    async (memoryId: string, content: string, category: MemoryCategory) => {
      const cleaned = content.trim();
      if (!cleaned) return;
      const existing = memories.find((m) => m.id === memoryId);
      if (!existing) return;
      const updated: DiaryMemory = { ...existing, content: cleaned, category };
      setMemories((prev) => {
        const next = prev.map((m) => (m.id === memoryId ? updated : m));
        if (sessionMode === 'guest') guestStorage.saveMemories(next);
        return next;
      });
      if (sessionMode === 'authenticated' && user) {
        try {
          await saveMemoryToFirestore(user.uid, updated);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to save memory changes.',
          );
        }
      }
    },
    [memories, sessionMode, user],
  );

  const deleteMemoryItem = useCallback(
    async (memoryId: string) => {
      setMemories((prev) => {
        const next = prev.filter((m) => m.id !== memoryId);
        if (sessionMode === 'guest') guestStorage.saveMemories(next);
        return next;
      });
      if (sessionMode === 'authenticated' && user) {
        try {
          await deleteMemoryFromFirestore(user.uid, memoryId);
        } catch (err) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to delete memory.',
          );
        }
      }
    },
    [sessionMode, user],
  );

  const clearAllMemories = useCallback(async () => {
    const ids = memories.map((m) => m.id);
    setMemories([]);
    if (sessionMode === 'guest') guestStorage.saveMemories([]);
    if (sessionMode === 'authenticated' && user && ids.length > 0) {
      try {
        await clearAllMemoriesInFirestore(user.uid, ids);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to clear stored memories.',
        );
      }
    }
  }, [memories, sessionMode, user]);

  const value: DiaryContextValue = {
    sessionMode,
    user,
    authReady,
    isLoadingData,
    isDiaryOpen,
    setIsDiaryOpen,
    entries,
    pages,
    currentSpreadIndex,
    setCurrentSpreadIndex,
    goToNextSpread,
    goToPrevSpread,
    createNewPage,
    jumpToPage,

    writingTool,
    setWritingTool,
    activeStrokes,
    dissolvingBatches,
    hasPendingInk: activeStrokes.length > 0 || rewrittenWords.length > 0,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    startStroke,
    appendStrokePoint,
    endStroke,
    eraseAtPoint,
    undoStroke,
    redoStroke,
    clearCurrentPage,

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
    viewArchivedExchange,
    returnToLiveParchment,

    isGenerating,
    generationPhase,
    errorMessage,
    clearError: () => setErrorMessage(null),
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
    regenerateLastResponse,
    retryLastSubmission,
    updateEntryContent,
    deleteEntry,

    memories,
    summaries,
    lastContextSources,
    updateMemoryItem,
    deleteMemoryItem,
    clearAllMemories,

    settings,
    updateSettings,
    resetSettings,

    activeDrawer,
    setActiveDrawer,

    enterGuestMode,
    signInWithGoogle,
    signOutAccount,
    clearGuestSession,

    guestImportOffer,
    confirmImportGuestDiary,
    dismissImportGuestDiary,

    reactionSignal,
    turnSignal,
    zoomSignal,
    requestZoom,
  };

  return <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>;
}

export function useDiary(): DiaryContextValue {
  const ctx = useContext(DiaryContext);
  if (!ctx) throw new Error('useDiary must be used within DiaryProvider');
  return ctx;
}
