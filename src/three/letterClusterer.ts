import { HandwritingStroke } from '../types/diary';
import { drawSmoothVariableStroke } from './strokeRenderer';

export interface LetterCluster {
  signature: string;
  side: 'left' | 'right';
  strokes: HandwritingStroke[];
  lineStrokes: HandwritingStroke[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  lineMinY: number;
  lineMaxY: number;
  spaceBefore: boolean;
  newlineBefore: boolean;
}

interface StrokeMetrics {
  stroke: HandwritingStroke;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

function measureStroke(stroke: HandwritingStroke): StrokeMetrics {
  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  for (const pt of stroke.points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }
  const pad = 0.002;
  minX = Math.max(0, minX - pad);
  maxX = Math.min(1, maxX + pad);
  minY = Math.max(0, minY - pad);
  maxY = Math.min(1, maxY + pad);
  return {
    stroke,
    minX,
    maxX,
    minY,
    maxY,
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    w: Math.max(0.004, maxX - minX),
    h: Math.max(0.004, maxY - minY),
  };
}

function median(values: number[], fallback: number): number {
  if (values.length === 0) return fallback;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function clusterPageStrokes(
  pageStrokes: HandwritingStroke[],
  side: 'left' | 'right',
  isSecondPageWithContent: boolean,
): LetterCluster[] {
  if (pageStrokes.length === 0) return [];

  const measured = pageStrokes
    .filter((s) => s.points.length > 0)
    .map(measureStroke);
  if (measured.length === 0) return [];

  const nonTinyHeights = measured
    .map((m) => m.h)
    .filter((h) => h >= 0.015);
  const typicalH = Math.min(0.16, Math.max(0.032, median(nonTinyHeights, 0.062)));
  const lineTol = Math.max(0.018, typicalH * 0.42);

  // 1. Group strokes into horizontal writing lines
  interface LineBucket {
    items: StrokeMetrics[];
    minY: number;
    maxY: number;
    avgY: number;
  }

  const byY = [...measured].sort((a, b) => a.cy - b.cy);
  const lines: LineBucket[] = [];

  for (const m of byY) {
    let bestLine: LineBucket | null = null;
    let bestDist = Infinity;

    for (const ln of lines) {
      const overlaps =
        m.minY <= ln.maxY + lineTol && m.maxY >= ln.minY - lineTol;
      if (overlaps) {
        const dist = Math.abs(m.cy - ln.avgY);
        if (dist < bestDist) {
          bestDist = dist;
          bestLine = ln;
        }
      }
    }

    if (bestLine) {
      bestLine.items.push(m);
      bestLine.minY = Math.min(bestLine.minY, m.minY);
      bestLine.maxY = Math.max(bestLine.maxY, m.maxY);
      const sumY = bestLine.items.reduce((acc, it) => acc + it.cy, 0);
      bestLine.avgY = sumY / bestLine.items.length;
    } else {
      lines.push({
        items: [m],
        minY: m.minY,
        maxY: m.maxY,
        avgY: m.cy,
      });
    }
  }

  lines.sort((a, b) => a.avgY - b.avgY);

  // 2. Within each line, sort left-to-right and cluster overlapping/accent strokes into single letters
  const result: LetterCluster[] = [];

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const ln = lines[lineIdx];
    const sortedX = [...ln.items].sort((a, b) => a.minX - b.minX);
    const lineH = Math.max(0.034, ln.maxY - ln.minY);
    const lineAllStrokes = sortedX.map((it) => it.stroke);

    interface MutableCluster {
      items: StrokeMetrics[];
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    }

    const clusters: MutableCluster[] = [];

    for (const m of sortedX) {
      let merged = false;
      for (let ci = clusters.length - 1; ci >= 0; ci--) {
        const c = clusters[ci];
        const xOverlap = Math.min(m.maxX, c.maxX) - Math.max(m.minX, c.minX);
        const cW = c.maxX - c.minX;
        const nextMinX = Math.min(c.minX, m.minX);
        const nextMaxX = Math.max(c.maxX, m.maxX);
        const mergedW = nextMaxX - nextMinX;

        const isTinyDotOrAccent =
          (m.w < 0.032 && m.h < 0.032 && m.cx >= c.minX - 0.014 && m.cx <= c.maxX + 0.014) ||
          (cW < 0.032 &&
            c.maxY - c.minY < 0.032 &&
            (c.minX + c.maxX) * 0.5 >= m.minX - 0.014 &&
            (c.minX + c.maxX) * 0.5 <= m.maxX + 0.014);

        const isHorizontalCrossbar =
          m.h < lineH * 0.42 &&
          m.w < lineH * 1.4 &&
          xOverlap > 0.001 &&
          m.cx >= c.minX - 0.015 &&
          m.cx <= c.maxX + 0.015;

        const maxSingleGlyphW = Math.max(lineH * 1.55, cW * 1.32, m.w * 1.32);
        const hasGenuineHorizontalOverlap = xOverlap > 0.0015 && mergedW <= maxSingleGlyphW;

        if (isTinyDotOrAccent || isHorizontalCrossbar || hasGenuineHorizontalOverlap) {
          c.items.push(m);
          c.minX = nextMinX;
          c.maxX = nextMaxX;
          c.minY = Math.min(c.minY, m.minY);
          c.maxY = Math.max(c.maxY, m.maxY);
          merged = true;
          break;
        }
      }

      if (!merged) {
        clusters.push({
          items: [m],
          minX: m.minX,
          maxX: m.maxX,
          minY: m.minY,
          maxY: m.maxY,
        });
      }
    }

    clusters.sort((a, b) => a.minX - b.minX);

    const spaceGapThreshold = Math.max(0.022, lineH * 0.34);

    for (let ci = 0; ci < clusters.length; ci++) {
      const c = clusters[ci];
      const prev = ci > 0 ? clusters[ci - 1] : null;
      const gapX = prev ? c.minX - prev.maxX : 0;

      const strokes = [...c.items]
        .sort((a, b) => a.stroke.createdAt - b.stroke.createdAt)
        .map((it) => it.stroke);

      const sigParts = strokes
        .map((s) => `${s.id}:${s.points.length}`)
        .join(',');

      result.push({
        signature: `${side}|${sigParts}`,
        side,
        strokes,
        lineStrokes: lineAllStrokes,
        minX: c.minX,
        maxX: c.maxX,
        minY: c.minY,
        maxY: c.maxY,
        lineMinY: ln.minY,
        lineMaxY: ln.maxY,
        spaceBefore: ci > 0 && gapX > spaceGapThreshold,
        newlineBefore:
          (lineIdx > 0 && ci === 0) || (lineIdx === 0 && ci === 0 && isSecondPageWithContent),
      });
    }
  }

  return result;
}

export function clusterStrokesIntoLetters(strokes: HandwritingStroke[]): LetterCluster[] {
  if (strokes.length === 0) return [];
  const leftStrokes = strokes.filter((s) => s.side === 'left');
  const rightStrokes = strokes.filter((s) => s.side === 'right');

  const leftClusters = clusterPageStrokes(leftStrokes, 'left', false);
  const rightClusters = clusterPageStrokes(
    rightStrokes,
    'right',
    leftClusters.length > 0,
  );
  return [...leftClusters, ...rightClusters];
}

export function groupClustersIntoWords(clusters: LetterCluster[]): LetterCluster[][] {
  const groups: LetterCluster[][] = [];
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    const startsNewWord =
      i === 0 ||
      c.spaceBefore ||
      c.newlineBefore ||
      c.side !== clusters[i - 1].side;
    if (startsNewWord) {
      groups.push([c]);
    } else {
      groups[groups.length - 1].push(c);
    }
  }
  return groups;
}

export function renderLetterClusterForRecognition(cluster: LetterCluster): string | null {
  if (cluster.strokes.length === 0) return null;

  const lineH = Math.max(0.032, cluster.lineMaxY - cluster.lineMinY);
  const glyphW = Math.max(0.012, cluster.maxX - cluster.minX);
  const padY = lineH * 0.3;
  const viewMinY = Math.max(0, cluster.lineMinY - padY);
  const viewMaxY = Math.min(1, cluster.lineMaxY + padY);
  const viewH = Math.max(0.04, viewMaxY - viewMinY);

  // Guarantee zero horizontal clipping even for wide connected cursive strokes
  const minRequiredViewW = glyphW + Math.max(lineH * 0.55, glyphW * 0.28);
  const rawRatio = minRequiredViewW / viewH;
  const targetRatio = Math.max(1.0, Math.min(6.0, rawRatio));
  const canvasH = 224;
  const canvasW = Math.min(1200, Math.round(canvasH * targetRatio));

  const viewW = Math.max(minRequiredViewW, viewH * targetRatio);
  const glyphCx = (cluster.minX + cluster.maxX) * 0.5;
  const viewMinX = glyphCx - viewW * 0.5;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#fcfaf4';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const topGuideY = ((cluster.lineMinY - viewMinY) / viewH) * canvasH;
  const botGuideY = ((cluster.lineMaxY - viewMinY) / viewH) * canvasH;
  ctx.strokeStyle = 'rgba(180, 170, 155, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8, topGuideY);
  ctx.lineTo(canvasW - 8, topGuideY);
  ctx.moveTo(8, botGuideY);
  ctx.lineTo(canvasW - 8, botGuideY);
  ctx.stroke();

  const targetIds = new Set(cluster.strokes.map((s) => s.id));
  // Compensate for strokeRenderer's (widthPx / 1024) scale factor so strokes stay bold & crisp (~5.5px)
  const scaleComp = 1024 / Math.max(200, canvasW);

  const mapStrokeToCrop = (stroke: HandwritingStroke) =>
    stroke.points.map((pt) => ({
      ...pt,
      x: (pt.x - viewMinX) / viewW,
      y: (pt.y - viewMinY) / viewH,
    }));

  for (const neighbor of cluster.lineStrokes) {
    if (targetIds.has(neighbor.id)) continue;
    const mapped = mapStrokeToCrop(neighbor);
    const inView = mapped.some((p) => p.x >= -0.08 && p.x <= 1.08);
    if (!inView) continue;
    drawSmoothVariableStroke(
      ctx,
      mapped,
      canvasW,
      canvasH,
      3.0 * scaleComp,
      '#bcb5aa',
      0.24,
      0.04,
    );
  }

  for (const stroke of cluster.strokes) {
    const mapped = mapStrokeToCrop(stroke);
    drawSmoothVariableStroke(
      ctx,
      mapped,
      canvasW,
      canvasH,
      Math.max(5.2, stroke.width * 1.45) * scaleComp,
      '#070709',
      1.0,
      0.06,
    );
  }

  return canvas.toDataURL('image/png');
}

export function renderWordGroupForRecognition(group: LetterCluster[]): string | null {
  if (group.length === 0) return null;
  const allStrokes = group.flatMap((c) => c.strokes);
  if (allStrokes.length === 0) return null;

  let minX = 1;
  let maxX = 0;
  let minY = 1;
  let maxY = 0;
  let lineMinY = 1;
  let lineMaxY = 0;

  for (const c of group) {
    if (c.minX < minX) minX = c.minX;
    if (c.maxX > maxX) maxX = c.maxX;
    if (c.minY < minY) minY = c.minY;
    if (c.maxY > maxY) maxY = c.maxY;
    if (c.lineMinY < lineMinY) lineMinY = c.lineMinY;
    if (c.lineMaxY > lineMaxY) lineMaxY = c.lineMaxY;
  }

  const wordW = Math.max(0.02, maxX - minX);
  const wordH = Math.max(0.032, Math.max(maxY - minY, lineMaxY - lineMinY));
  const padY = wordH * 0.34;
  const viewMinY = Math.max(0, Math.min(minY, lineMinY) - padY);
  const viewMaxY = Math.min(1, Math.max(maxY, lineMaxY) + padY);
  const viewH = Math.max(0.05, viewMaxY - viewMinY);

  const padX = Math.max(wordH * 0.42, wordW * 0.14);
  const viewW = Math.max(viewH * 1.25, wordW + padX * 2);
  const cx = (minX + maxX) * 0.5;
  const viewMinX = cx - viewW * 0.5;

  const canvasH = 240;
  const canvasW = Math.max(280, Math.min(1280, Math.round(canvasH * (viewW / viewH))));

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#fcfaf4';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const topGuideY = ((lineMinY - viewMinY) / viewH) * canvasH;
  const botGuideY = ((lineMaxY - viewMinY) / viewH) * canvasH;
  ctx.strokeStyle = 'rgba(175, 165, 150, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, topGuideY);
  ctx.lineTo(canvasW - 10, topGuideY);
  ctx.moveTo(10, botGuideY);
  ctx.lineTo(canvasW - 10, botGuideY);
  ctx.stroke();

  const scaleComp = 1024 / Math.max(240, canvasW);
  for (const stroke of allStrokes) {
    const mapped = stroke.points.map((pt) => ({
      ...pt,
      x: (pt.x - viewMinX) / viewW,
      y: (pt.y - viewMinY) / viewH,
    }));
    drawSmoothVariableStroke(
      ctx,
      mapped,
      canvasW,
      canvasH,
      Math.max(5.6, stroke.width * 1.55) * scaleComp,
      '#070709',
      1.0,
      0.06,
    );
  }

  return canvas.toDataURL('image/png');
}
