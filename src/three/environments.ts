import * as THREE from 'three';
import { ENVIRONMENT_PRESETS } from '../constants/presets';
import { EnvironmentPresetId, EnvironmentSettings } from '../types/diary';
import { createDeskTextures } from './proceduralTextures';

interface CandleInstance {
  group: THREE.Group;
  flame: THREE.Mesh;
  light: THREE.PointLight;
  baseIntensity: number;
  basePos: THREE.Vector3;
  phase: number;
}

export interface EnvironmentRig {
  group: THREE.Group;
  updateSettings: (settings: EnvironmentSettings, anisotropy: number) => void;
  triggerMagicalReaction: (intensity: number) => void;
  tick: (time: number, delta: number, settings: EnvironmentSettings) => void;
  dispose: () => void;
}

export function createEnvironmentRig(
  scene: THREE.Scene,
  initialSettings: EnvironmentSettings,
  anisotropy: number,
  isSoftwareGl: boolean,
): EnvironmentRig {
  const group = new THREE.Group();
  scene.add(group);

  const disposables: Array<{ dispose: () => void }> = [];

  // Desk tabletop
  let currentPreset: EnvironmentPresetId = initialSettings.preset;
  let deskTextures = createDeskTextures(
    ENVIRONMENT_PRESETS[currentPreset].deskColor,
    currentPreset,
    anisotropy,
  );

  const deskGeo = new THREE.BoxGeometry(6.8, 0.18, 4.6);
  const deskMat = new THREE.MeshStandardMaterial({
    map: deskTextures.map,
    normalMap: deskTextures.normalMap,
    roughnessMap: deskTextures.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
  });
  disposables.push(deskGeo, deskMat);

  const deskMesh = new THREE.Mesh(deskGeo, deskMat);
  deskMesh.position.set(0, -0.09, 0);
  deskMesh.receiveShadow = true;
  group.add(deskMesh);

  // Subtle architectural backdrop silhouettes (Bookshelf / Stone Columns)
  const backdropGroup = new THREE.Group();
  group.add(backdropGroup);

  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x16100c, roughness: 0.85 });
  const stoneWallMat = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.92 });
  const emeraldGlowMat = new THREE.MeshBasicMaterial({
    color: 0x1c5947,
    transparent: true,
    opacity: 0.22,
  });
  const moonlightMat = new THREE.MeshBasicMaterial({
    color: 0x4b638a,
    transparent: true,
    opacity: 0.18,
  });
  disposables.push(darkWoodMat, stoneWallMat, emeraldGlowMat, moonlightMat);

  // Bookshelf backdrop for library/study presets
  const shelfGroup = new THREE.Group();
  const shelfBackGeo = new THREE.BoxGeometry(8.5, 4.5, 0.2);
  const shelfPlankGeo = new THREE.BoxGeometry(8.5, 0.08, 0.45);
  const bookSpineGeo = new THREE.BoxGeometry(0.11, 0.48, 0.28);
  disposables.push(shelfBackGeo, shelfPlankGeo, bookSpineGeo);

  const shelfBack = new THREE.Mesh(shelfBackGeo, darkWoodMat);
  shelfBack.position.set(0, 1.8, -2.55);
  shelfGroup.add(shelfBack);

  for (let row = 0; row < 3; row++) {
    const plank = new THREE.Mesh(shelfPlankGeo, darkWoodMat);
    plank.position.set(0, 0.55 + row * 0.78, -2.35);
    shelfGroup.add(plank);
  }

  const bookCount = 42;
  const bookInst = new THREE.InstancedMesh(bookSpineGeo, darkWoodMat, bookCount);
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  for (let i = 0; i < bookCount; i++) {
    const row = i % 3;
    const col = Math.floor(i / 3);
    dummy.position.set(-2.6 + col * 0.36 + (row % 2) * 0.04, 0.82 + row * 0.78, -2.36);
    dummy.rotation.set(0, 0, (Math.sin(i * 1.7) * 0.06));
    dummy.scale.set(0.8 + (i % 4) * 0.18, 0.85 + (i % 3) * 0.14, 1);
    dummy.updateMatrix();
    bookInst.setMatrixAt(i, dummy.matrix);
    tmpColor.setHSL(0.05 + (i % 5) * 0.03, 0.35, 0.12 + (i % 4) * 0.04);
    bookInst.setColorAt(i, tmpColor);
  }
  bookInst.instanceMatrix.needsUpdate = true;
  if (bookInst.instanceColor) bookInst.instanceColor.needsUpdate = true;
  bookInst.computeBoundingSphere();
  shelfGroup.add(bookInst);
  backdropGroup.add(shelfGroup);

  // Stone columns & tall window glow for Slytherin / Stone Chamber / Classroom
  const stoneGroup = new THREE.Group();
  const pillarGeo = new THREE.BoxGeometry(0.55, 5.0, 0.55);
  const windowGeo = new THREE.PlaneGeometry(1.8, 3.4);
  disposables.push(pillarGeo, windowGeo);

  for (const px of [-2.4, 2.4]) {
    const pillar = new THREE.Mesh(pillarGeo, stoneWallMat);
    pillar.position.set(px, 2.2, -2.3);
    stoneGroup.add(pillar);
  }
  const windowGlow = new THREE.Mesh(windowGeo, moonlightMat);
  windowGlow.position.set(0, 2.2, -2.45);
  stoneGroup.add(windowGlow);
  backdropGroup.add(stoneGroup);

  // Lighting Rig (max 3 shadow casters: Key directional + 1 candle shadow)
  const hemiLight = new THREE.HemisphereLight(0x526078, 0x1a1410, 0.5);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffbe78, 1.35);
  keyLight.position.set(2.8, 4.4, 2.4);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 1024;
  keyLight.shadow.mapSize.height = 1024;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.8;
  keyLight.shadow.camera.right = 2.8;
  keyLight.shadow.camera.top = 2.8;
  keyLight.shadow.camera.bottom = -2.8;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7a94c9, 0.55);
  rimLight.position.set(-2.6, 2.8, -2.6);
  scene.add(rimLight);

  // Candles
  const candles: CandleInstance[] = [];
  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa68344,
    metalness: 0.88,
    roughness: 0.28,
  });
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.62 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
  const holderBaseGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.06, 16);
  const holderStemGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.16, 12);
  const waxGeo = new THREE.CylinderGeometry(0.06, 0.068, 0.34, 14);
  const flameGeo = new THREE.ConeGeometry(0.024, 0.085, 10);
  disposables.push(brassMat, waxMat, flameMat, holderBaseGeo, holderStemGeo, waxGeo, flameGeo);

  const candleCoords: Array<[number, number, number]> = [
    [-1.88, 0, -0.78],
    [1.92, 0, -0.92],
    [-2.05, 0, 0.65],
  ];

  candleCoords.forEach(([cx, cy, cz], idx) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);

    const base = new THREE.Mesh(holderBaseGeo, brassMat);
    base.position.y = 0.03;
    base.castShadow = true;
    const stem = new THREE.Mesh(holderStemGeo, brassMat);
    stem.position.y = 0.12;
    stem.castShadow = true;
    const wax = new THREE.Mesh(waxGeo, waxMat);
    wax.position.y = 0.36;
    wax.castShadow = true;
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.58;

    const pLight = new THREE.PointLight(0xffa94d, 1.4, 7, 1.8);
    pLight.position.set(0, 0.66, 0);
    pLight.castShadow = idx === 0 && !isSoftwareGl;
    if (pLight.castShadow) {
      pLight.shadow.mapSize.width = 512;
      pLight.shadow.mapSize.height = 512;
      pLight.shadow.bias = -0.002;
    }

    cGroup.add(base, stem, wax, flame, pLight);
    group.add(cGroup);
    candles.push({
      group: cGroup,
      flame,
      light: pLight,
      baseIntensity: 1.4,
      basePos: new THREE.Vector3(cx, 0.66, cz),
      phase: idx * 2.17,
    });
  });

  // Floating Dust & Magical Particles
  const maxParticles = 220;
  const partPos = new Float32Array(maxParticles * 3);
  const partSeeds = new Float32Array(maxParticles * 3);
  for (let i = 0; i < maxParticles; i++) {
    partPos[i * 3] = (Math.random() - 0.5) * 5.2;
    partPos[i * 3 + 1] = 0.15 + Math.random() * 2.6;
    partPos[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
    partSeeds[i * 3] = Math.random() * Math.PI * 2;
    partSeeds[i * 3 + 1] = 0.25 + Math.random() * 0.55;
    partSeeds[i * 3 + 2] = Math.random();
  }
  // Soft circular radial-gradient sprite texture for dust motes (avoids hard white pixel squares)
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const sCtx = spriteCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 240, 210, 0.55)');
  grad.addColorStop(1, 'rgba(255, 240, 210, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 64, 64);
  const partTex = new THREE.CanvasTexture(spriteCanvas);

  const partGeo = new THREE.BufferGeometry();
  partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
  const partMat = new THREE.PointsMaterial({
    color: 0xffcb85,
    map: partTex,
    size: 0.036,
    transparent: true,
    opacity: 0.34,
    alphaTest: 0.01,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(partTex, partGeo, partMat);
  const particles = new THREE.Points(partGeo, partMat);
  group.add(particles);

  // Atmospheric Fog
  const fog = new THREE.FogExp2(0x120c08, 0.09);
  scene.fog = fog;
  scene.background = new THREE.Color(0x0b0806);

  let reactionBoost = 0;

  const updateSettings = (settings: EnvironmentSettings, texAnisotropy: number) => {
    const meta = ENVIRONMENT_PRESETS[settings.preset];

    if (settings.preset !== currentPreset) {
      currentPreset = settings.preset;
      const old = deskTextures;
      deskTextures = createDeskTextures(meta.deskColor, currentPreset, texAnisotropy);
      deskMat.map = deskTextures.map;
      deskMat.normalMap = deskTextures.normalMap;
      deskMat.roughnessMap = deskTextures.roughnessMap;
      deskMat.needsUpdate = true;
      old.map.dispose();
      old.normalMap.dispose();
      old.roughnessMap.dispose();
    }

    // Background & Fog
    const bgCol = new THREE.Color(meta.bgColor).multiplyScalar(1.3 - settings.backgroundDarkness * 0.75);
    const fogCol = new THREE.Color(meta.fogColor).multiplyScalar(1.25 - settings.backgroundDarkness * 0.7);
    scene.background = bgCol;
    fog.color.copy(fogCol);
    fog.density = 0.02 + settings.atmosphericFog * 0.16;

    // Backdrops visibility per preset
    shelfGroup.visible =
      settings.preset === 'hogwarts-library' || settings.preset === 'candlelit-study';
    stoneGroup.visible =
      settings.preset === 'slytherin-common-room' ||
      settings.preset === 'abandoned-classroom' ||
      settings.preset === 'ancient-stone-chamber';
    windowGlow.material =
      settings.preset === 'slytherin-common-room' ? emeraldGlowMat : moonlightMat;

    // Color temperature shift (-1 cool blue, +1 warm amber)
    const keyCol = new THREE.Color(meta.keyLightColor);
    if (settings.lightTemperature > 0) {
      keyCol.lerp(new THREE.Color(0xff9f45), settings.lightTemperature * 0.45);
    } else {
      keyCol.lerp(new THREE.Color(0xa6c4f0), -settings.lightTemperature * 0.45);
    }

    keyLight.color.copy(keyCol);
    keyLight.intensity = 0.7 + settings.ambientBrightness * 1.4;
    keyLight.shadow.intensity = settings.shadowIntensity;

    hemiLight.color.set(meta.ambientColor);
    hemiLight.intensity = 0.28 + settings.ambientBrightness * 0.7;
    rimLight.color.set(meta.rimLightColor);
    rimLight.intensity = 0.3 + settings.ambientBrightness * 0.55;

    candles.forEach((c, idx) => {
      const active = idx < meta.candleCount && settings.candleBrightness > 0.03;
      c.group.visible = active;
      c.baseIntensity = settings.candleBrightness * (1.2 + (idx === 0 ? 0.3 : 0));
    });

    partMat.color.set(meta.particleColor);
    partGeo.setDrawRange(0, Math.round(maxParticles * settings.particleDensity));
    particles.visible = settings.particleDensity > 0.02;
  };

  const triggerMagicalReaction = (intensity: number) => {
    reactionBoost = Math.max(reactionBoost, Math.min(1.5, intensity));
  };

  const tick = (time: number, delta: number, settings: EnvironmentSettings) => {
    if (reactionBoost > 0) {
      reactionBoost = Math.max(0, reactionBoost - delta * 0.9);
    }

    // Gentle candle flicker (disabled if reducedMotion)
    for (const c of candles) {
      if (!c.group.visible) continue;
      if (settings.reducedMotion) {
        c.light.intensity = c.baseIntensity;
        c.flame.scale.set(1, 1, 1);
      } else {
        const flicker =
          Math.sin(time * 7.2 + c.phase) * 0.08 +
          Math.sin(time * 13.7 + c.phase * 1.4) * 0.05 +
          Math.sin(time * 24.1 + c.phase) * 0.03;
        const surge = reactionBoost * Math.sin(time * 16 + c.phase) * 0.45;
        c.light.intensity = Math.max(0.1, c.baseIntensity * (1 + flicker + surge));
        c.flame.scale.set(
          1 + flicker * 0.4,
          1 + flicker * 0.9 + Math.abs(surge) * 0.35,
          1 + flicker * 0.4,
        );
      }
    }

    // Drift dust/magical particles
    if (particles.visible && !settings.reducedMotion) {
      const attr = partGeo.attributes.position as THREE.BufferAttribute;
      const count = Math.round(maxParticles * settings.particleDensity);
      for (let i = 0; i < count; i++) {
        const seed = partSeeds[i * 3];
        const speed = partSeeds[i * 3 + 1];
        let y = attr.getY(i) + delta * speed * 0.08;
        if (y > 2.75) y = 0.15;
        const x = attr.getX(i) + Math.sin(time * 0.6 + seed) * delta * 0.03;
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    deskTextures.map.dispose();
    deskTextures.normalMap.dispose();
    deskTextures.roughnessMap.dispose();
  };

  updateSettings(initialSettings, anisotropy);

  return {
    group,
    updateSettings,
    triggerMagicalReaction,
    tick,
    dispose,
  };
}
