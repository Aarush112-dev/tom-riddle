import { HandwritingPoint, HandwritingStroke } from '../types/diary';

export interface DrawStrokesOptions {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  strokes: HandwritingStroke[];
  inkSpread?: number;
  dissolveProgress?: number; // 0 = intact, 1 = fully absorbed into parchment
  shimmerPhase?: number; // >0 when diary is interpreting strokes
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function resolveStrokeInkColor(color?: string | null): string {
  if (!color || color === '#120e0b' || color === '#101814') {
    return '#000000';
  }
  return color;
}

export function drawSmoothVariableStroke(
  ctx: CanvasRenderingContext2D,
  points: HandwritingPoint[],
  widthPx: number,
  heightPx: number,
  baseStrokeWidth: number,
  color: string,
  opacity: number,
  inkSpread: number,
  bleedScale = 1,
  bleedBlur = 0,
) {
  if (points.length === 0) return;

  const resolvedColor = resolveStrokeInkColor(color);
  ctx.save();
  ctx.fillStyle = resolvedColor;
  ctx.strokeStyle = resolvedColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = clamp(opacity, 0, 1);

  if (bleedBlur > 0) {
    ctx.shadowColor = resolvedColor;
    ctx.shadowBlur = 0.4 + inkSpread * 0.5 + bleedBlur;
  } else if (inkSpread > 0.15) {
    ctx.shadowColor = resolvedColor;
    ctx.shadowBlur = inkSpread * 0.35;
  }

  const scaleFactor = widthPx / 1024;
  const effectiveBase = Math.max(2.2, baseStrokeWidth * scaleFactor * bleedScale);

  if (points.length === 1) {
    const p0 = points[0];
    const r = Math.max(1.4, effectiveBase * (0.58 + p0.p * 0.65) * 0.56);
    ctx.beginPath();
    ctx.arc(p0.x * widthPx, p0.y * heightPx, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Stamp smooth quadratic curve segments with pressure & velocity width modulation
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const prev = i > 0 ? points[i - 1] : p0;
    const next = i + 2 < points.length ? points[i + 2] : p1;

    const x0 = ((prev.x + p0.x) * 0.5) * widthPx;
    const y0 = ((prev.y + p0.y) * 0.5) * heightPx;
    const cx = p0.x * widthPx;
    const cy = p0.y * heightPx;
    const x1 = ((p0.x + p1.x) * 0.5) * widthPx;
    const y1 = ((p0.y + p1.y) * 0.5) * heightPx;

    const segDist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.min(18, Math.ceil(segDist / 2.2)));

    const pressureA = p0.p;
    const pressureB = (p0.p + p1.p) * 0.5;
    const dt = Math.max(1, (p1.t - p0.t) || 16);
    const speed = Math.hypot(p1.x - p0.x, p1.y - p0.y) / dt;
    const velocityTaper = clamp(1.06 - speed * 90, 0.76, 1.14);
    const nextPressure = next.p;

    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const tm = (t0 + t1) * 0.5;

      const inv0 = 1 - t0;
      const sx = inv0 * inv0 * x0 + 2 * inv0 * t0 * cx + t0 * t0 * x1;
      const sy = inv0 * inv0 * y0 + 2 * inv0 * t0 * cy + t0 * t0 * y1;

      const inv1 = 1 - t1;
      const ex = inv1 * inv1 * x0 + 2 * inv1 * t1 * cx + t1 * t1 * x1;
      const ey = inv1 * inv1 * y0 + 2 * inv1 * t1 * cy + t1 * t1 * y1;

      const pInterp = pressureA + (pressureB - pressureA) * tm + (nextPressure - pressureB) * 0.1 * tm;
      const widthAtStep = effectiveBase * (0.58 + clamp(pInterp, 0.2, 1) * 0.72) * velocityTaper;

      ctx.lineWidth = Math.max(1.6, widthAtStep);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  }

  // Final tip stroke to last point
  const last = points[points.length - 1];
  const prevLast = points[points.length - 2];
  ctx.lineWidth = Math.max(1.6, effectiveBase * (0.58 + last.p * 0.7) * 0.94);
  ctx.beginPath();
  ctx.moveTo(((prevLast.x + last.x) * 0.5) * widthPx, ((prevLast.y + last.y) * 0.5) * heightPx);
  ctx.lineTo(last.x * widthPx, last.y * heightPx);
  ctx.stroke();

  ctx.restore();
}

export function drawStrokesOnCanvas(opts: DrawStrokesOptions) {
  const {
    ctx,
    width,
    height,
    strokes,
    inkSpread = 0.35,
    dissolveProgress = 0,
    shimmerPhase = 0,
  } = opts;

  if (strokes.length === 0) return;

  const total = strokes.length;
  for (let i = 0; i < total; i++) {
    const stroke = strokes[i];
    if (stroke.points.length === 0) continue;

    let activePoints = stroke.points;
    let alpha = stroke.opacity;
    let bleedScale = 1;
    let bleedBlur = 0;

    if (dissolveProgress > 0.001) {
      // Stagger fade-out organically across strokes so handwriting dissolves smoothly into parchment
      const start = (i / Math.max(1, total)) * 0.28;
      const localT = clamp((dissolveProgress - start) / 0.72, 0, 1);
      if (localT >= 0.995) continue;

      const eased = localT * localT * (3 - 2 * localT);
      bleedScale = 1 + Math.sin(eased * Math.PI) * 0.25;
      bleedBlur = eased * 7.0;
      alpha = stroke.opacity * (1 - eased);
    }

    drawSmoothVariableStroke(
      ctx,
      activePoints,
      width,
      height,
      stroke.width,
      stroke.color,
      alpha,
      inkSpread,
      bleedScale,
      bleedBlur,
    );

    if (shimmerPhase > 0 && dissolveProgress <= 0.001 && stroke.points.length > 0) {
      // Subtle warm golden shimmer traveling gently across handwritten lines during recognition
      const sweepY = ((shimmerPhase * 0.55) % 1.2) - 0.1;
      const midPt = stroke.points[Math.floor(stroke.points.length * 0.5)];
      const dist = Math.abs(midPt.y - sweepY);
      if (dist < 0.14) {
        const glowStrength = (1 - dist / 0.14) * 0.45;
        ctx.save();
        drawSmoothVariableStroke(
          ctx,
          stroke.points,
          width,
          height,
          stroke.width * 1.15,
          '#b48d46',
          glowStrength,
          0.9,
          1.2,
          5,
        );
        ctx.restore();
      }
    }
  }
}

export function renderStrokesToPreviewCanvas(
  canvas: HTMLCanvasElement,
  strokes: HandwritingStroke[],
  pageBgHex = '#ecdab8',
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = pageBgHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal laid guide lines
  ctx.strokeStyle = 'rgba(110, 82, 48, 0.12)';
  ctx.lineWidth = 1;
  const step = Math.round(h * 0.048);
  for (let y = Math.round(h * 0.11); y < h * 0.91; y += step) {
    ctx.beginPath();
    ctx.moveTo(w * 0.09, y);
    ctx.lineTo(w * 0.91, y);
    ctx.stroke();
  }

  const boosted = strokes.map((s) => ({
    ...s,
    width: Math.max(7.5, s.width * 1.35),
  }));

  drawStrokesOnCanvas({
    ctx,
    width: w,
    height: h,
    strokes: boosted,
    inkSpread: 0.25,
  });
}

export function renderStrokesForRecognition(strokes: HandwritingStroke[]): string | null {
  if (strokes.length === 0) return null;
  const leftStrokes = strokes.filter((s) => s.side === 'left');
  const rightStrokes = strokes.filter((s) => s.side === 'right');

  const hasLeft = leftStrokes.length > 0;
  const hasRight = rightStrokes.length > 0;
  if (!hasLeft && !hasRight) return null;

  const pageW = 1400;
  const pageH = 1900;
  const canvas = document.createElement('canvas');
  canvas.width = hasLeft && hasRight ? pageW * 2 : pageW;
  canvas.height = pageH;

  const ctx = canvas.getContext('2d')!;
  // Clean high-contrast warm white backdrop for optimal multimodal handwriting legibility
  ctx.fillStyle = '#fcfaf4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const renderCleanPage = (list: HandwritingStroke[], offsetX: number) => {
    ctx.save();
    ctx.translate(offsetX, 0);
    for (const stroke of list) {
      drawSmoothVariableStroke(
        ctx,
        stroke.points,
        pageW,
        pageH,
        Math.max(3.6, stroke.width * 1.15),
        '#0c0c0e',
        1.0,
        0.1,
      );
    }
    ctx.restore();
  };

  if (hasLeft && hasRight) {
    renderCleanPage(leftStrokes, 0);
    // Faint vertical spine divider so Gemini cleanly separates left page from right page
    ctx.fillStyle = 'rgba(120, 110, 95, 0.28)';
    ctx.fillRect(pageW - 2, 40, 4, pageH - 80);
    renderCleanPage(rightStrokes, pageW);
  } else if (hasLeft) {
    renderCleanPage(leftStrokes, 0);
  } else {
    renderCleanPage(rightStrokes, 0);
  }

  return canvas.toDataURL('image/png');
}

function distToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = clamp(t, 0, 1);
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return (px - projX) * (px - projX) + (py - projY) * (py - projY);
}

export function findStrokeIdAtPoint(
  strokes: HandwritingStroke[],
  side: 'left' | 'right',
  xNorm: number,
  yNorm: number,
  radiusNorm = 0.025,
): string | null {
  const rSq = radiusNorm * radiusNorm;
  for (let i = strokes.length - 1; i >= 0; i--) {
    const stroke = strokes[i];
    if (stroke.side !== side) continue;
    const pts = stroke.points;
    if (pts.length === 1) {
      const dx = pts[0].x - xNorm;
      const dy = pts[0].y - yNorm;
      if (dx * dx + dy * dy <= rSq) return stroke.id;
    }
    for (let j = 0; j < pts.length - 1; j++) {
      if (distToSegmentSq(xNorm, yNorm, pts[j].x, pts[j].y, pts[j + 1].x, pts[j + 1].y) <= rSq) {
        return stroke.id;
      }
    }
  }
  return null;
}
