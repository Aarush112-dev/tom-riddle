import * as THREE from 'three';
import { DiaryAppearanceSettings, EnvironmentPresetId } from '../types/diary';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise(x * freq, y * freq) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export interface LeatherTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createLeatherTextures(
  appearance: DiaryAppearanceSettings,
  anisotropy: number,
  isFrontCover = true,
): LeatherTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;

  const [baseR, baseG, baseB] = hexToRgb(appearance.leatherColor);
  const heightMap = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const wearFactor =
    appearance.coverCondition === 'weathered'
      ? 1.0
      : appearance.coverCondition === 'worn'
        ? 0.55
        : 0.15;
  const cornerWear = appearance.cornerWear;

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const idx = y * size + x;
      const pIdx = idx * 4;

      let grain = 0;
      if (appearance.leatherTexture === 'pebbled') {
        const cell = smoothNoise(nx * 64, ny * 64);
        grain = cell * 0.65 + fbm(nx * 18, ny * 18, 3) * 0.35;
      } else if (appearance.leatherTexture === 'cracked') {
        const n1 = Math.abs(fbm(nx * 14, ny * 14, 4) - 0.5) * 2;
        grain = Math.pow(n1, 0.45) * 0.75 + smoothNoise(nx * 48, ny * 48) * 0.25;
      } else if (appearance.leatherTexture === 'calfskin') {
        grain = fbm(nx * 26, ny * 26, 3) * 0.5 + smoothNoise(nx * 90, ny * 90) * 0.15;
      } else {
        grain = fbm(nx * 22, ny * 22, 4);
      }

      // Edge & corner wear
      const dx = Math.min(nx, 1 - nx);
      const dy = Math.min(ny, 1 - ny);
      const edgeDist = Math.min(dx, dy);
      const cornerDist = Math.hypot(
        nx < 0.5 ? nx : 1 - nx,
        ny < 0.5 ? ny : 1 - ny,
      );
      const edgeWear = Math.max(0, 1 - edgeDist / 0.08) * wearFactor;
      const cornerPolish = Math.max(0, 1 - cornerDist / 0.18) * cornerWear;

      // Subtle embossed border groove
      const inBorder =
        Math.abs(dx - 0.075) < 0.005 || Math.abs(dy - 0.06) < 0.005;
      const borderDip =
        appearance.decorativeDetails !== 'minimal' && inBorder ? -0.25 : 0;

      const h = grain + borderDip - edgeWear * 0.12;
      heightMap[idx] = h;

      const shade = 0.78 + grain * 0.32 - edgeWear * 0.12 + cornerPolish * 0.14;
      const wornWarmth = cornerPolish * 24 + edgeWear * 14;
      cImg.data[pIdx] = Math.min(255, Math.max(0, baseR * shade + wornWarmth));
      cImg.data[pIdx + 1] = Math.min(255, Math.max(0, baseG * shade + wornWarmth * 0.72));
      cImg.data[pIdx + 2] = Math.min(255, Math.max(0, baseB * shade + wornWarmth * 0.45));
      cImg.data[pIdx + 3] = 255;

      // Roughness: polished corners are smoother, deep grain is rougher
      const roughVal = Math.min(
        245,
        Math.max(70, (0.72 - cornerPolish * 0.32 + (1 - grain) * 0.18) * 255),
      );
      rImg.data[pIdx] = roughVal;
      rImg.data[pIdx + 1] = roughVal;
      rImg.data[pIdx + 2] = roughVal;
      rImg.data[pIdx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Scratches & gold/blind border detailing
  if (wearFactor > 0.25) {
    const scratchCount = Math.floor(18 * wearFactor);
    cCtx.strokeStyle = `rgba(180, 150, 115, ${0.1 * wearFactor})`;
    cCtx.lineWidth = 1;
    for (let i = 0; i < scratchCount; i++) {
      const sx = hash2D(i, 11.3) * size;
      const sy = hash2D(i, 29.7) * size;
      const len = 16 + hash2D(i, 41.1) * 48;
      const ang = hash2D(i, 73.9) * Math.PI * 2;
      cCtx.beginPath();
      cCtx.moveTo(sx, sy);
      cCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      cCtx.stroke();
    }
  }

  if (appearance.decorativeDetails !== 'minimal') {
    const padX = size * 0.075;
    const padY = size * 0.06;
    cCtx.strokeStyle =
      appearance.decorativeDetails === 'brass-corners'
        ? 'rgba(188, 154, 88, 0.34)'
        : appearance.decorativeDetails === 'silver-clasps'
          ? 'rgba(186, 198, 204, 0.34)'
          : 'rgba(0, 0, 0, 0.42)';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(padX, padY, size - padX * 2, size - padY * 2);
    cCtx.lineWidth = 1;
    cCtx.strokeRect(padX + 6, padY + 6, size - (padX + 6) * 2, size - (padY + 6) * 2);

    if (!isFrontCover) {
      // Subtle stamped "T. M. RIDDLE" on the lower back cover (book-accurate!)
      cCtx.save();
      cCtx.fillStyle =
        appearance.decorativeDetails === 'brass-corners'
          ? 'rgba(196, 162, 96, 0.52)'
          : 'rgba(180, 174, 162, 0.38)';
      cCtx.font = '600 18px "Cormorant Garamond", Georgia, serif';
      cCtx.textAlign = 'center';
      cCtx.fillText('T. M. RIDDLE', size / 2, size * 0.87);
      cCtx.restore();
    }
  }

  // Build Sobel Normal Map
  const nImg = nCtx.createImageData(size, size);
  const strength = 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dX = (heightMap[y * size + xp] - heightMap[y * size + xm]) * strength;
      const dY = (heightMap[yp * size + x] - heightMap[ym * size + x]) * strength;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1);

      const pIdx = (y * size + x) * 4;
      nImg.data[pIdx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = anisotropy;

  return { map, normalMap, roughnessMap };
}

export function createPageEdgeTexture(pageColor: string, anisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(pageColor);

  ctx.fillStyle = `rgb(${Math.round(r * 0.88)}, ${Math.round(g * 0.85)}, ${Math.round(b * 0.78)})`;
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal page stack striations
  for (let y = 0; y < h; y += 2) {
    const n = hash2D(y, 13.7);
    const alpha = 0.08 + n * 0.18;
    ctx.fillStyle = n > 0.5 ? `rgba(60, 42, 24, ${alpha})` : `rgba(255, 248, 232, ${alpha * 0.6})`;
    ctx.fillRect(0, y, w, 1);
  }

  // Subtle vertical aging gradient
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(35, 24, 14, 0.24)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(35, 24, 14, 0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createMarbledEndpaperTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const ny = y / size;
      const swirl = Math.sin(nx * 14 + fbm(nx * 6, ny * 6, 3) * 8);
      const vein = (swirl + 1) * 0.5;
      const pIdx = (y * size + x) * 4;
      img.data[pIdx] = Math.round(22 + vein * 28);
      img.data[pIdx + 1] = Math.round(28 + vein * 34);
      img.data[pIdx + 2] = Math.round(24 + vein * 26);
      img.data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createDeskTextures(
  deskHex: string,
  envPreset: EnvironmentPresetId,
  anisotropy: number,
): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext('2d')!;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const [baseR, baseG, baseB] = hexToRgb(deskHex);
  const isStone = envPreset === 'ancient-stone-chamber' || envPreset === 'slytherin-common-room';
  const hMap = new Float32Array(size * size);
  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const idx = y * size + x;
      const pIdx = idx * 4;

      let v = 0;
      if (isStone) {
        v = fbm(nx * 10, ny * 10, 4) * 0.75 + smoothNoise(nx * 40, ny * 40) * 0.25;
      } else {
        // Wood grain planks
        const plank = Math.floor(ny * 5);
        const plankSeam = Math.abs((ny * 5) % 1 - 0.5) > 0.49 ? -0.35 : 0;
        const warp = fbm(nx * 4 + plank * 2.1, ny * 12, 3) * 1.4;
        const rings = Math.sin((ny * 28 + warp * 4) * Math.PI) * 0.5 + 0.5;
        v = rings * 0.6 + fbm(nx * 24, ny * 6, 3) * 0.4 + plankSeam;
      }
      hMap[idx] = v;

      const shade = 0.72 + v * 0.45;
      cImg.data[pIdx] = Math.min(255, Math.max(0, baseR * shade));
      cImg.data[pIdx + 1] = Math.min(255, Math.max(0, baseG * shade));
      cImg.data[pIdx + 2] = Math.min(255, Math.max(0, baseB * shade));
      cImg.data[pIdx + 3] = 255;

      const rough = isStone
        ? Math.round((0.78 - v * 0.2) * 255)
        : Math.round((0.55 - v * 0.18) * 255);
      rImg.data[pIdx] = rough;
      rImg.data[pIdx + 1] = rough;
      rImg.data[pIdx + 2] = rough;
      rImg.data[pIdx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const nImg = nCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dX = (hMap[y * size + xp] - hMap[y * size + xm]) * 1.8;
      const dY = (hMap[yp * size + x] - hMap[ym * size + x]) * 1.8;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1);
      const pIdx = (y * size + x) * 4;
      nImg.data[pIdx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = anisotropy;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2, 2);
  normalMap.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = anisotropy;

  return { map, normalMap, roughnessMap };
}

export function createParchmentBaseCanvas(
  appearance: DiaryAppearanceSettings,
  side: 'left' | 'right',
  width = 1024,
  height = 1400,
  ruledLines = true,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(appearance.pageColor);

  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(0, 0, width, height);

  // Subtle paper fibres & organic mottling
  const fibreCount = appearance.paperTexture === 'vellum' ? 750 : 1400;
  for (let i = 0; i < fibreCount; i++) {
    const x = hash2D(i, 3.1) * width;
    const y = hash2D(i, 7.9) * height;
    const len = 6 + hash2D(i, 12.7) * 20;
    const ang = hash2D(i, 21.3) * Math.PI;
    const dark = hash2D(i, 33.5) > 0.45;
    ctx.strokeStyle = dark
      ? 'rgba(92, 68, 40, 0.036)'
      : 'rgba(255, 250, 238, 0.05)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Subtle laid lines or linen weave
  if (appearance.paperTexture === 'laid-parchment' || appearance.paperTexture === 'linen') {
    ctx.strokeStyle = 'rgba(110, 86, 56, 0.028)';
    ctx.lineWidth = 1;
    const step = appearance.paperTexture === 'linen' ? 14 : 26;
    for (let y = 0; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  // Occasional subtle age spots / foxing (kept subtle so handwriting remains crisp)
  for (let i = 0; i < 16; i++) {
    const sx = hash2D(i, 51.1) * width;
    const sy = hash2D(i, 61.9) * height;
    const rad = 14 + hash2D(i, 71.3) * 48;
    const spotGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    spotGrad.addColorStop(0, 'rgba(128, 92, 50, 0.032)');
    spotGrad.addColorStop(1, 'rgba(128, 92, 50, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }

  // Faint antique diary ruled guide lines for straight freehand writing
  if (ruledLines) {
    const lineStartX = side === 'right' ? width * 0.11 : width * 0.085;
    const lineEndX = side === 'left' ? width * 0.89 : width * 0.915;
    ctx.strokeStyle = 'rgba(98, 70, 38, 0.14)';
    ctx.lineWidth = 1.25;
    const lineStep = 64;
    for (let y = 148; y <= height - 125; y += lineStep) {
      ctx.beginPath();
      ctx.moveTo(lineStartX, y);
      ctx.lineTo(lineEndX, y);
      ctx.stroke();
    }
  }

  // Controlled spine gutter shadow + outer deckle edge aging for crisp page boundaries
  const spineGrad = ctx.createLinearGradient(
    side === 'left' ? width : 0,
    0,
    side === 'left' ? width - 105 : 105,
    0,
  );
  spineGrad.addColorStop(0, 'rgba(34, 22, 12, 0.24)');
  spineGrad.addColorStop(0.45, 'rgba(54, 36, 20, 0.06)');
  spineGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, width, height);

  const outerGrad = ctx.createLinearGradient(
    side === 'left' ? 0 : width,
    0,
    side === 'left' ? 42 : width - 42,
    0,
  );
  outerGrad.addColorStop(0, 'rgba(66, 44, 22, 0.24)');
  outerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle top/bottom border tone + crisp outer edge hairline
  const topGrad = ctx.createLinearGradient(0, 0, 0, 40);
  topGrad.addColorStop(0, 'rgba(66, 44, 22, 0.15)');
  topGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, 40);

  const botGrad = ctx.createLinearGradient(0, height, 0, height - 44);
  botGrad.addColorStop(0, 'rgba(66, 44, 22, 0.16)');
  botGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, height - 44, width, 44);

  ctx.strokeStyle = 'rgba(72, 48, 24, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, width - 3, height - 3);

  return canvas;
}
