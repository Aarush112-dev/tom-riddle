import {
  DiaryAppearanceSettings,
  DiaryEntry,
  DissolvingStrokeBatch,
  HandwritingStroke,
  RewrittenWordFadeSpan,
  TypographySettings,
} from '../types/diary';
import { drawStrokesOnCanvas } from './strokeRenderer';

export interface RenderPageParams {
  canvas: HTMLCanvasElement;
  baseParchment: HTMLCanvasElement;
  side: 'left' | 'right';
  pageNumber: number;
  appearance: DiaryAppearanceSettings;
  typography: TypographySettings;

  // Live handwritten ink strokes on this page
  userStrokes: HandwritingStroke[];
  dissolvingBatches?: DissolvingStrokeBatch[];
  userDissolveProgress: number; // 0 = intact, 1 = completely faded out
  isInterpreting: boolean;

  // Rewritten user cursive entry on the side the user wrote on
  visibleUserEntry: DiaryEntry | null;
  userTargetSide: 'left' | 'right';
  userCursiveFadeIn: number; // 0 = invisible, 1 = fully faded in
  userCursiveDissolve: number; // 0 = intact, 1 = completely faded out
  userWordFadeSpans?: RewrittenWordFadeSpan[];

  // Tom Riddle's active visible ink on the opposite page
  visibleTomEntry: DiaryEntry | null;
  tomTargetSide: 'left' | 'right';
  isTomAnimating: boolean;
  tomRevealCharCount: number; // Continuous float for smooth character-by-character fade-in
  tomFadeIn: number; // 0..1 overall entry fade-in
  tomDissolveProgress: number; // 0 = intact, 1 = faded out

  // Optional Archive inspection mode (shows a historical passage cleanly)
  archivedSpread?: {
    userEntry?: DiaryEntry | null;
    tomEntry?: DiaryEntry | null;
  } | null;

  inkPulsePhase?: number;
}

export interface RenderedPageResult {
  caretUV: { u: number; v: number } | null;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(t: number) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function getMarginPx(appearance: DiaryAppearanceSettings, width: number, height: number) {
  const factor =
    appearance.pageMargins === 'compact'
      ? 0.08
      : appearance.pageMargins === 'generous'
        ? 0.13
        : 0.105;
  return {
    left: Math.round(width * factor),
    right: Math.round(width * factor),
    top: Math.round(height * 0.1),
    bottom: Math.round(height * 0.09),
  };
}

function measureAndWrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

function resolveInkColor(color?: string | null): string {
  if (!color || color === '#120e0b' || color === '#101814') {
    return '#000000';
  }
  return color;
}

function drawInkLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  fontSizePx: number,
  inkSpread: number,
  opacityMultiplier = 1,
  wetRatio = 0,
  magicalEffects = true,
  dissolveProgress = 0,
) {
  if (!text) return;

  ctx.save();
  const fadeOut = 1 - smoothstep(dissolveProgress);
  const alpha = clamp(opacityMultiplier, 0, 1) * fadeOut;
  if (alpha <= 0.008) {
    ctx.restore();
    return;
  }

  const inkHex = resolveInkColor(color);
  ctx.globalAlpha = alpha * (1 - wetRatio * 0.08);
  if (wetRatio > 0.04 || dissolveProgress > 0.01) {
    ctx.shadowColor = inkHex;
    ctx.shadowBlur = 0.4 + inkSpread * 0.6 + wetRatio * 3.5 + dissolveProgress * 7.5;
  } else if (inkSpread > 0.15) {
    ctx.shadowColor = inkHex;
    ctx.shadowBlur = inkSpread * 0.35;
  }

  // Stronger stroke reinforcement keeps handwriting bold, dark, and easy to read on parchment
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.15, fontSizePx * 0.026);
  ctx.strokeStyle = inkHex;
  ctx.strokeText(text, x, y);

  ctx.fillStyle = inkHex;
  ctx.fillText(text, x, y);

  if (wetRatio > 0.05 && dissolveProgress < 0.15) {
    ctx.shadowBlur = 5 * wetRatio;
    ctx.shadowColor = magicalEffects ? 'rgba(18, 56, 42, 0.48)' : inkHex;
    ctx.globalAlpha = alpha * 0.3 * wetRatio;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function renderCursiveEntryBlock(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  xStart: number;
  maxWidth: number;
  startY: number;
  maxBottomY: number;
  entry: DiaryEntry;
  fontName: string;
  baseFontPx: number;
  lineSpacing: number;
  inkColor: string;
  inkSpread: number;
  magicalEffects: boolean;
  isAnimating: boolean;
  revealCharCount: number;
  fadeInProgress: number;
  dissolveProgress: number;
  wordFadeSpans?: RewrittenWordFadeSpan[];
  inkPulsePhase: number;
}): { caretUV: { u: number; v: number } | null } {
  const {
    ctx,
    width,
    height,
    xStart,
    maxWidth,
    startY,
    maxBottomY,
    entry,
    fontName,
    baseFontPx,
    lineSpacing,
    inkColor,
    inkSpread,
    magicalEffects,
    isAnimating,
    revealCharCount,
    fadeInProgress,
    dissolveProgress,
    wordFadeSpans,
    inkPulsePhase,
  } = params;

  const resScale = width / 1024;
  const basePx = Math.round(baseFontPx * 2.42 * resScale);
  const thinScriptScale =
    fontName === 'Alex Brush' || fontName === 'La Belle Aurore' || fontName === 'Reenie Beanie'
      ? 1.34
      : fontName === 'Marck Script'
        ? 1.18
        : fontName === 'Caveat'
          ? 1.15
          : 1.08;
  const fontSize = Math.round(basePx * thinScriptScale);
  const lineHeight = Math.round(fontSize * (lineSpacing || 1.46));

  ctx.save();
  const buildFont = (sz: number) => {
    const weight =
      fontName === 'Cormorant Garamond' || fontName === 'Caveat' || fontName === 'Libre Baskerville'
        ? '600 '
        : '';
    const style = fontName === 'Cormorant Garamond' ? 'italic ' : '';
    return `${style}${weight}${sz}px "${fontName}", "Caveat", "Marck Script", Georgia, serif`;
  };
  ctx.font = buildFont(fontSize);
  ctx.textAlign = 'left';

  // Wrap full text first so layout stays completely stable during fade-in
  let lines = measureAndWrap(ctx, entry.content, maxWidth);
  let activeFontSize = fontSize;
  let activeLineHeight = lineHeight;
  const availableH = maxBottomY - startY;
  if (lines.length * activeLineHeight > availableH && lines.length > 0) {
    const ratio = Math.max(0.54, availableH / (lines.length * activeLineHeight));
    activeFontSize = Math.round(fontSize * ratio);
    activeLineHeight = Math.round(lineHeight * ratio);
    ctx.font = buildFont(activeFontSize);
    lines = measureAndWrap(ctx, entry.content, maxWidth);
  }

  let cursorY = startY;
  let caretUV: { u: number; v: number } | null = null;
  const totalFadeIn = smoothstep(fadeInProgress);
  const FADE_WINDOW = 10; // Smooth character fade-in trail width

  let globalCharCursor = 0;

  for (let li = 0; li < lines.length; li++) {
    if (cursorY > maxBottomY) break;
    const lineText = lines[li];
    const lineLen = lineText.length;

    const lineDissolve =
      dissolveProgress > 0.001
        ? clamp((dissolveProgress - (li / Math.max(1, lines.length)) * 0.25) / 0.75, 0, 1)
        : 0;

    if (!isAnimating) {
      const lineStartIdx = globalCharCursor;
      const lineEndIdx = lineStartIdx + lineLen;
      const nowMs = performance.now();

      // Progressive smooth top-to-bottom line fade-in for non-streamed cursive
      const stagger = (li / Math.max(1, lines.length)) * 0.3;
      const lineFadeIn =
        fadeInProgress < 0.999
          ? smoothstep((fadeInProgress - stagger) / 0.7)
          : 1;

      const activeSpans = (wordFadeSpans ?? []).filter(
        (sp) =>
          sp.endChar > lineStartIdx &&
          sp.startChar < lineEndIdx &&
          nowMs < sp.fadeStartAt + Math.max(1, sp.durationMs),
      );

      if (activeSpans.length === 0) {
        drawInkLine(
          ctx,
          lineText,
          xStart,
          cursorY,
          inkColor,
          activeFontSize,
          inkSpread,
          lineFadeIn * totalFadeIn,
          0,
          magicalEffects,
          lineDissolve,
        );
      } else {
        const sortedSpans = [...activeSpans].sort((a, b) => a.startChar - b.startChar);
        let relCursor = 0;

        for (const sp of sortedSpans) {
          const segStart = clamp(sp.startChar - lineStartIdx, 0, lineLen);
          const segEnd = clamp(sp.endChar - lineStartIdx, 0, lineLen);
          if (segStart > relCursor) {
            const settledSlice = lineText.slice(relCursor, segStart);
            const sliceX =
              relCursor > 0 ? xStart + ctx.measureText(lineText.slice(0, relCursor)).width : xStart;
            drawInkLine(
              ctx,
              settledSlice,
              sliceX,
              cursorY,
              inkColor,
              activeFontSize,
              inkSpread,
              lineFadeIn * totalFadeIn,
              0,
              magicalEffects,
              lineDissolve,
            );
          }

          if (segEnd > segStart) {
            const wordSlice = lineText.slice(segStart, segEnd);
            const wordX =
              segStart > 0 ? xStart + ctx.measureText(lineText.slice(0, segStart)).width : xStart;
            const rawT = clamp((nowMs - sp.fadeStartAt) / Math.max(1, sp.durationMs), 0, 1);
            const wordAlpha = smoothstep(rawT) * lineFadeIn * totalFadeIn;
            const wetness = rawT > 0 ? 1 - rawT : 0;
            if (wordAlpha > 0.01) {
              drawInkLine(
                ctx,
                wordSlice,
                wordX,
                cursorY,
                inkColor,
                activeFontSize,
                inkSpread,
                wordAlpha,
                wetness,
                magicalEffects,
                lineDissolve,
              );
            }
          }
          relCursor = Math.max(relCursor, segEnd);
        }

        if (relCursor < lineLen) {
          const tailSlice = lineText.slice(relCursor);
          const tailX =
            relCursor > 0 ? xStart + ctx.measureText(lineText.slice(0, relCursor)).width : xStart;
          drawInkLine(
            ctx,
            tailSlice,
            tailX,
            cursorY,
            inkColor,
            activeFontSize,
            inkSpread,
            lineFadeIn * totalFadeIn,
            0,
            magicalEffects,
            lineDissolve,
          );
        }
      }

      globalCharCursor += lineLen + 1;
      cursorY += activeLineHeight;
      continue;
    }

    // Character-by-character continuous smooth fade-in (preserves cursive ligatures on settled prefix)
    const lineStartIdx = globalCharCursor;
    const lineEndIdx = lineStartIdx + lineLen;
    globalCharCursor = lineEndIdx + 1;

    if (revealCharCount <= lineStartIdx) {
      cursorY += activeLineHeight;
      continue;
    }

    // Characters whose fadeIn >= 0.99 belong to the settled prefix drawn in a single stroke
    const fullCount = clamp(Math.floor(revealCharCount - FADE_WINDOW - lineStartIdx), 0, lineLen);
    const visibleCount = clamp(Math.ceil(revealCharCount - lineStartIdx), 0, lineLen);

    if (fullCount > 0) {
      const settledPart = lineText.slice(0, fullCount);
      drawInkLine(
        ctx,
        settledPart,
        xStart,
        cursorY,
        inkColor,
        activeFontSize,
        inkSpread,
        totalFadeIn,
        0,
        magicalEffects,
        lineDissolve,
      );
    }

    let lastVisibleX =
      fullCount > 0 ? xStart + ctx.measureText(lineText.slice(0, fullCount)).width : xStart;

    for (let ci = fullCount; ci < visibleCount; ci++) {
      const ch = lineText[ci];
      const charProgress = clamp((revealCharCount - (lineStartIdx + ci)) / FADE_WINDOW, 0, 1);
      const charAlpha = smoothstep(charProgress) * totalFadeIn;
      const wetness = 1 - charProgress;

      // Measure prefix from xStart so ligature spacing remains natural
      const charX = xStart + ctx.measureText(lineText.slice(0, ci)).width;
      const nextX = xStart + ctx.measureText(lineText.slice(0, ci + 1)).width;
      lastVisibleX = nextX;

      if (charAlpha > 0.01) {
        drawInkLine(
          ctx,
          ch,
          charX,
          cursorY,
          inkColor,
          activeFontSize,
          inkSpread,
          charAlpha,
          wetness,
          magicalEffects,
          lineDissolve,
        );
      }

      if (
        magicalEffects &&
        ci === visibleCount - 1 &&
        lineDissolve < 0.1 &&
        charAlpha > 0.08
      ) {
        const shimmerGrad = ctx.createRadialGradient(
          nextX + 4,
          cursorY - activeFontSize * 0.25,
          1,
          nextX + 4,
          cursorY - activeFontSize * 0.25,
          22 + Math.sin(inkPulsePhase * 6) * 4,
        );
        shimmerGrad.addColorStop(0, `rgba(170, 138, 76, ${(0.34 * charAlpha).toFixed(3)})`);
        shimmerGrad.addColorStop(1, 'rgba(170, 138, 76, 0)');
        ctx.fillStyle = shimmerGrad;
        ctx.fillRect(nextX - 24, cursorY - 40, 56, 56);
      }
    }

    if (revealCharCount >= lineStartIdx && revealCharCount <= lineEndIdx + FADE_WINDOW + 1) {
      caretUV = {
        u: clamp(lastVisibleX / width, 0.08, 0.92),
        v: clamp(1 - cursorY / height, 0.08, 0.92),
      };
    }

    cursorY += activeLineHeight;
  }

  ctx.restore();
  return { caretUV };
}

export function renderPageToCanvas(params: RenderPageParams): RenderedPageResult {
  const {
    canvas,
    baseParchment,
    side,
    pageNumber,
    appearance,
    typography,
    userStrokes,
    dissolvingBatches,
    userDissolveProgress,
    isInterpreting,
    visibleUserEntry,
    userTargetSide,
    userCursiveFadeIn,
    userCursiveDissolve,
    userWordFadeSpans,
    visibleTomEntry,
    tomTargetSide,
    isTomAnimating,
    tomRevealCharCount,
    tomFadeIn,
    tomDissolveProgress,
    archivedSpread,
    inkPulsePhase = 0,
  } = params;

  const ctx = canvas.getContext('2d')!;
  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(baseParchment, 0, 0, width, height);

  const margins = getMarginPx(appearance, width, height);
  const spineExtra = side === 'left' ? 24 : 30;
  const xStart = side === 'right' ? margins.left + spineExtra : margins.left;
  const xEnd = side === 'left' ? width - margins.right - spineExtra : width - margins.right;
  const maxWidth = xEnd - xStart;

  // Subtle parchment page number in bottom outer corner
  ctx.save();
  ctx.fillStyle = 'rgba(32, 22, 12, 0.72)';
  ctx.font = 'italic 24px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  const numX = side === 'left' ? xStart : xEnd;
  ctx.fillText(String(pageNumber), numX, height - Math.round(margins.bottom * 0.45));
  ctx.restore();

  // Archive inspection mode: reconstruct a past exchange onto the parchment in cursive
  if (archivedSpread) {
    if (side === 'left' && archivedSpread.userEntry) {
      const ue = archivedSpread.userEntry;
      renderCursiveEntryBlock({
        ctx,
        width,
        height,
        xStart,
        maxWidth,
        startY: margins.top + 48,
        maxBottomY: height - margins.bottom,
        entry: ue,
        fontName: ue.fontFamily || typography.userFont || 'Caveat',
        baseFontPx: typography.userFontSize || 28,
        lineSpacing: typography.userLineSpacing || 1.46,
        inkColor: resolveInkColor(ue.inkColor || typography.userInkColor),
        inkSpread: typography.inkSpread,
        magicalEffects: typography.magicalEffects,
        isAnimating: false,
        revealCharCount: Infinity,
        fadeInProgress: 1,
        dissolveProgress: 0,
        inkPulsePhase,
      });
      return { caretUV: null };
    }
    if (side === 'right' && archivedSpread.tomEntry) {
      const te = archivedSpread.tomEntry;
      return renderCursiveEntryBlock({
        ctx,
        width,
        height,
        xStart,
        maxWidth,
        startY: margins.top + 48,
        maxBottomY: height - margins.bottom,
        entry: te,
        fontName: te.fontFamily || typography.tomFont || 'Marck Script',
        baseFontPx: typography.tomFontSize || 28,
        lineSpacing: typography.tomLineSpacing || 1.48,
        inkColor: resolveInkColor(te.inkColor || typography.tomInkColor),
        inkSpread: typography.inkSpread,
        magicalEffects: typography.magicalEffects,
        isAnimating: false,
        revealCharCount: Infinity,
        fadeInProgress: 1,
        dissolveProgress: 0,
        inkPulsePhase,
      });
    }
    return { caretUV: null };
  }

  let caretUV: { u: number; v: number } | null = null;

  // 1. Render user's rewritten cursive message on their page (fades in after raw strokes fade out)
  if (
    visibleUserEntry &&
    userTargetSide === side &&
    userCursiveFadeIn > 0.005 &&
    userCursiveDissolve < 0.995
  ) {
    renderCursiveEntryBlock({
      ctx,
      width,
      height,
      xStart,
      maxWidth,
      startY: margins.top + 48,
      maxBottomY: height - margins.bottom,
      entry: visibleUserEntry,
      fontName: visibleUserEntry.fontFamily || typography.userFont || 'Caveat',
      baseFontPx: typography.userFontSize || 28,
      lineSpacing: typography.userLineSpacing || 1.46,
      inkColor: resolveInkColor(visibleUserEntry.inkColor || typography.userInkColor),
      inkSpread: typography.inkSpread,
      magicalEffects: typography.magicalEffects,
      isAnimating: false,
      revealCharCount: Infinity,
      fadeInProgress: userCursiveFadeIn,
      dissolveProgress: userCursiveDissolve,
      wordFadeSpans: userWordFadeSpans,
      inkPulsePhase,
    });
  }

  // 2. Render Tom Riddle's active cursive ink on the opposite page
  if (
    visibleTomEntry &&
    tomTargetSide === side &&
    tomFadeIn > 0.005 &&
    tomDissolveProgress < 0.995
  ) {
    const tomRes = renderCursiveEntryBlock({
      ctx,
      width,
      height,
      xStart,
      maxWidth,
      startY: margins.top + 48,
      maxBottomY: height - margins.bottom,
      entry: visibleTomEntry,
      fontName: visibleTomEntry.fontFamily || typography.tomFont || 'Marck Script',
      baseFontPx: typography.tomFontSize || 28,
      lineSpacing: typography.tomLineSpacing || 1.48,
      inkColor: resolveInkColor(visibleTomEntry.inkColor || typography.tomInkColor),
      inkSpread: typography.inkSpread,
      magicalEffects: typography.magicalEffects,
      isAnimating: isTomAnimating,
      revealCharCount: tomRevealCharCount,
      fadeInProgress: tomFadeIn,
      dissolveProgress: tomDissolveProgress,
      inkPulsePhase,
    });
    if (tomRes.caretUV) {
      caretUV = tomRes.caretUV;
    }
  }

  // 3. Render fading-out raw stroke batches for recently rewritten words
  if (dissolvingBatches && dissolvingBatches.length > 0) {
    const nowMs = performance.now();
    for (const batch of dissolvingBatches) {
      const sideBatchStrokes = batch.strokes.filter((s) => s.side === side);
      if (sideBatchStrokes.length === 0) continue;
      const progress =
        batch.durationMs <= 0
          ? 1
          : clamp((nowMs - batch.startAt) / batch.durationMs, 0, 1);
      if (progress >= 0.995) continue;
      drawStrokesOnCanvas({
        ctx,
        width,
        height,
        strokes: sideBatchStrokes,
        inkSpread: typography.inkSpread,
        dissolveProgress: progress,
      });
    }
  }

  // 4. Render user's live freehand handwriting strokes on top
  if (userStrokes.length > 0 && userDissolveProgress < 0.995) {
    drawStrokesOnCanvas({
      ctx,
      width,
      height,
      strokes: userStrokes,
      inkSpread: typography.inkSpread,
      dissolveProgress: userDissolveProgress,
      shimmerPhase: isInterpreting ? inkPulsePhase : 0,
    });
  }

  return { caretUV };
}
