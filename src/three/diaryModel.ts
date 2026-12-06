import * as THREE from 'three';
import {
  DiaryAppearanceSettings,
  QuillStyle,
} from '../types/diary';
import {
  createLeatherTextures,
  createMarbledEndpaperTexture,
  createPageEdgeTexture,
  LeatherTextureSet,
} from './proceduralTextures';

export interface DiaryModelHandles {
  root: THREE.Group;
  frontCoverPivot: THREE.Group;
  backCoverGroup: THREE.Group;
  spineGroup: THREE.Group;
  leftPageBlock: THREE.Mesh;
  rightPageBlock: THREE.Mesh;
  leftPageMesh: THREE.Mesh;
  rightPageMesh: THREE.Mesh;
  turningPageGroup: THREE.Group;
  turningFrontMesh: THREE.Mesh;
  turningBackMesh: THREE.Mesh;
  quillGroup: THREE.Group;
  inkwellGroup: THREE.Group;
  hitClosedBox: THREE.Mesh;
  hitLeftPage: THREE.Mesh;
  hitRightPage: THREE.Mesh;
  leftPageMaterial: THREE.MeshPhysicalMaterial;
  rightPageMaterial: THREE.MeshPhysicalMaterial;
  turningFrontMaterial: THREE.MeshPhysicalMaterial;
  turningBackMaterial: THREE.MeshPhysicalMaterial;
  applyAppearance: (appearance: DiaryAppearanceSettings, anisotropy: number) => void;
  updateQuillAppearance: (style: QuillStyle) => void;
  setOpenProgress: (t: number, thicknessScale: number) => void;
  setTurnProgress: (t: number, active: boolean) => void;
  updateQuillPose: (params: {
    enabled: boolean;
    isOpen: boolean;
    isWriting: boolean;
    targetSide: 'left' | 'right';
    caretUV: { u: number; v: number } | null;
    time: number;
    delta: number;
  }) => void;
  dispose: () => void;
}

const PAGE_SEG_X = 28;
const PAGE_SEG_Y = 20;

export const DIARY_DIMS = {
  pageW: 1.18,
  pageH: 1.62,
  coverW: 1.25,
  coverH: 1.70,
  coverThick: 0.032,
  baseBlockThick: 0.14,
};

function createCurvedPageGeometry(
  width: number,
  height: number,
  side: 'left' | 'right',
  flipHorizontalUV = false,
): THREE.BufferGeometry {
  const geom = new THREE.PlaneGeometry(width, height, PAGE_SEG_X, PAGE_SEG_Y);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    // Shift so x=0 is at the spine edge
    const u = (rawX + width * 0.5) / width; // 0..1 from left edge to right edge of plane
    const archDist = side === 'right' ? u : 1 - u; // 0 at spine, 1 at outer edge

    const x = side === 'right' ? 0.012 + archDist * width : -0.012 - archDist * width;
    const archY = Math.sin(archDist * Math.PI) * 0.044 + (1 - Math.pow(1 - archDist, 2)) * 0.008;

    pos.setX(i, x);
    pos.setY(i, archY);

    if (flipHorizontalUV) {
      uv.setX(i, 1 - uv.getX(i));
    }
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

function createTurnablePageGeometry(
  width: number,
  height: number,
  isBackFace: boolean,
): { geometry: THREE.BufferGeometry; baseX: Float32Array; baseZ: Float32Array } {
  const geom = new THREE.PlaneGeometry(width, height, PAGE_SEG_X, PAGE_SEG_Y);
  geom.rotateX(-Math.PI / 2);
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const baseX = new Float32Array(pos.count);
  const baseZ = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const rawX = pos.getX(i);
    const x = rawX + width * 0.5 + 0.012; // 0.012 .. width + 0.012
    pos.setX(i, x);
    baseX[i] = x;
    baseZ[i] = pos.getZ(i);
    if (isBackFace) {
      uv.setX(i, 1 - uv.getX(i));
    }
  }

  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geom.computeVertexNormals();
  return { geometry: geom, baseX, baseZ };
}

function updateTurnGeometryBend(
  geom: THREE.BufferGeometry,
  baseX: Float32Array,
  baseZ: Float32Array,
  width: number,
  height: number,
  turnT: number,
  isBackFace: boolean,
) {
  const pos = geom.attributes.position;
  const sinT = Math.sin(turnT * Math.PI);
  const offsetNormal = isBackFace ? -0.0012 : 0.0012;

  for (let i = 0; i < pos.count; i++) {
    const x = baseX[i];
    const z = baseZ[i];
    const u = Math.min(1, Math.max(0, (x - 0.012) / width));
    const v = (z + height * 0.5) / height; // 0 top .. 1 bottom

    // Resting arch at start/end + dynamic S-bend & corner lag mid-turn
    const restingArch = Math.sin(u * Math.PI) * 0.044 * (1 - sinT * 0.65);
    const dynamicCurl =
      -sinT * (Math.pow(u, 1.8) * 0.19 + Math.sin(u * Math.PI) * 0.06 * (v - 0.5));
    const y = restingArch + dynamicCurl + offsetNormal;

    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
}

export function createDiaryModel(
  initialAppearance: DiaryAppearanceSettings,
  anisotropy: number,
): DiaryModelHandles {
  const root = new THREE.Group();
  root.name = 'TomRiddleDiary';

  const disposables: Array<{ dispose: () => void }> = [];
  const { coverW, coverH, coverThick, pageW, pageH, baseBlockThick } = DIARY_DIMS;

  let frontLeatherTex: LeatherTextureSet = createLeatherTextures(initialAppearance, anisotropy, true);
  let backLeatherTex: LeatherTextureSet = createLeatherTextures(initialAppearance, anisotropy, false);
  let pageEdgeTex = createPageEdgeTexture(initialAppearance.pageColor, anisotropy);
  const endpaperTex = createMarbledEndpaperTexture(anisotropy);
  disposables.push(endpaperTex);

  const frontLeatherMat = new THREE.MeshPhysicalMaterial({
    map: frontLeatherTex.map,
    normalMap: frontLeatherTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: frontLeatherTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
    clearcoat: initialAppearance.coverCondition === 'pristine' ? 0.15 : 0.06,
    clearcoatRoughness: 0.65,
  });

  const backLeatherMat = new THREE.MeshPhysicalMaterial({
    map: backLeatherTex.map,
    normalMap: backLeatherTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: backLeatherTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.04,
  });

  const endpaperMat = new THREE.MeshStandardMaterial({
    map: endpaperTex,
    roughness: 0.88,
    metalness: 0.0,
  });

  const metalTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xb89652,
    metalness: 0.92,
    roughness: 0.24,
    anisotropy: 0.5,
  });

  const pageEdgeMat = new THREE.MeshStandardMaterial({
    map: pageEdgeTex,
    roughness: 0.9,
    metalness: 0.0,
  });

  const pageBlockTopMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialAppearance.pageColor),
    roughness: 0.92,
    metalness: 0.0,
  });

  disposables.push(frontLeatherMat, backLeatherMat, endpaperMat, metalTrimMat, pageEdgeMat, pageBlockTopMat);

  // 1. Back Cover Group (extends from spine x=0 to +coverW)
  const backCoverGroup = new THREE.Group();
  const backBoardGeom = new THREE.BoxGeometry(coverW, coverThick, coverH);
  disposables.push(backBoardGeom);
  const backBoard = new THREE.Mesh(backBoardGeom, [
    backLeatherMat,
    backLeatherMat,
    endpaperMat, // inner top face visible when open
    backLeatherMat, // outer bottom face (with T. M. RIDDLE stamp!)
    backLeatherMat,
    backLeatherMat,
  ]);
  backBoard.position.set(coverW * 0.5, coverThick * 0.5, 0);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  backCoverGroup.add(backBoard);

  // Corner metal protectors on Back Cover
  const cornerGeo = new THREE.BoxGeometry(0.11, coverThick + 0.004, 0.11);
  disposables.push(cornerGeo);
  const backCorners: THREE.Mesh[] = [];
  const cornerPositions: Array<[number, number]> = [
    [coverW - 0.052, coverH * 0.5 - 0.052],
    [coverW - 0.052, -coverH * 0.5 + 0.052],
  ];
  for (const [cx, cz] of cornerPositions) {
    const c = new THREE.Mesh(cornerGeo, metalTrimMat);
    c.position.set(cx, coverThick * 0.5, cz);
    c.castShadow = true;
    backCoverGroup.add(c);
    backCorners.push(c);
  }
  root.add(backCoverGroup);

  // 2. Front Cover Pivot (hinged at spine x=0)
  const frontCoverPivot = new THREE.Group();
  frontCoverPivot.position.set(0, coverThick + baseBlockThick, 0);
  const frontBoardGeom = new THREE.BoxGeometry(coverW, coverThick, coverH);
  disposables.push(frontBoardGeom);
  const frontBoard = new THREE.Mesh(frontBoardGeom, [
    frontLeatherMat,
    frontLeatherMat,
    frontLeatherMat, // top when closed
    endpaperMat, // bottom when closed -> faces UP when opened!
    frontLeatherMat,
    frontLeatherMat,
  ]);
  frontBoard.position.set(coverW * 0.5, coverThick * 0.5, 0);
  frontBoard.castShadow = true;
  frontBoard.receiveShadow = true;
  frontCoverPivot.add(frontBoard);

  const frontCorners: THREE.Mesh[] = [];
  for (const [cx, cz] of cornerPositions) {
    const c = new THREE.Mesh(cornerGeo, metalTrimMat);
    c.position.set(cx, coverThick * 0.5, cz);
    c.castShadow = true;
    frontCoverPivot.add(c);
    frontCorners.push(c);
  }
  root.add(frontCoverPivot);

  // 3. Spine Group (curved spine + 5 raised ribs)
  const spineGroup = new THREE.Group();
  const spineGeo = new THREE.CylinderGeometry(
    baseBlockThick * 0.58,
    baseBlockThick * 0.58,
    coverH,
    18,
    1,
    false,
    Math.PI * 0.5,
    Math.PI,
  );
  spineGeo.rotateX(Math.PI / 2);
  disposables.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, frontLeatherMat);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  spineGroup.add(spineMesh);

  const spineRibs: THREE.Mesh[] = [];
  const ribGeo = new THREE.TorusGeometry(baseBlockThick * 0.59, 0.012, 8, 16, Math.PI);
  ribGeo.rotateY(Math.PI * 0.5);
  disposables.push(ribGeo);
  const ribOffsets = [-0.58, -0.29, 0, 0.29, 0.58];
  for (const rz of ribOffsets) {
    const rib = new THREE.Mesh(ribGeo, frontLeatherMat);
    rib.position.set(0, 0, rz);
    rib.rotation.x = Math.PI * 0.5;
    rib.rotation.z = Math.PI * 0.5;
    spineGroup.add(rib);
    spineRibs.push(rib);
  }
  root.add(spineGroup);

  // 4. Page Stack Blocks (Right and Left)
  const rightBlockGeo = new THREE.BoxGeometry(pageW, baseBlockThick, pageH);
  const leftBlockGeo = new THREE.BoxGeometry(pageW, baseBlockThick, pageH);
  disposables.push(rightBlockGeo, leftBlockGeo);

  const rightPageBlock = new THREE.Mesh(rightBlockGeo, [
    pageEdgeMat,
    pageEdgeMat,
    pageBlockTopMat,
    pageEdgeMat,
    pageEdgeMat,
    pageEdgeMat,
  ]);
  rightPageBlock.position.set(0.012 + pageW * 0.5, coverThick + baseBlockThick * 0.5, 0);
  rightPageBlock.castShadow = true;
  rightPageBlock.receiveShadow = true;
  root.add(rightPageBlock);

  const leftPageBlock = new THREE.Mesh(leftBlockGeo, [
    pageEdgeMat,
    pageEdgeMat,
    pageBlockTopMat,
    pageEdgeMat,
    pageEdgeMat,
    pageEdgeMat,
  ]);
  leftPageBlock.position.set(-0.012 - pageW * 0.5, coverThick + baseBlockThick * 0.5, 0);
  leftPageBlock.castShadow = true;
  leftPageBlock.receiveShadow = true;
  root.add(leftPageBlock);

  // 5. Active Curved Parchment Spread Pages
  const leftPageGeo = createCurvedPageGeometry(pageW, pageH, 'left');
  const rightPageGeo = createCurvedPageGeometry(pageW, pageH, 'right');
  disposables.push(leftPageGeo, rightPageGeo);

  const leftPageMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 1.0,
    metalness: 0.0,
    specularIntensity: 0.05,
    envMapIntensity: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const rightPageMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 1.0,
    metalness: 0.0,
    specularIntensity: 0.05,
    envMapIntensity: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(leftPageMaterial, rightPageMaterial);

  const leftPageMesh = new THREE.Mesh(leftPageGeo, leftPageMaterial);
  leftPageMesh.receiveShadow = true;
  leftPageMesh.userData = { role: 'left-page' };
  leftPageMesh.layers.enable(1);
  root.add(leftPageMesh);

  const rightPageMesh = new THREE.Mesh(rightPageGeo, rightPageMaterial);
  rightPageMesh.receiveShadow = true;
  rightPageMesh.userData = { role: 'right-page' };
  rightPageMesh.layers.enable(1);
  root.add(rightPageMesh);

  // 6. Articulated Turning Page Mesh
  const turningPageGroup = new THREE.Group();
  const frontTurnData = createTurnablePageGeometry(pageW, pageH, false);
  const backTurnData = createTurnablePageGeometry(pageW, pageH, true);
  disposables.push(frontTurnData.geometry, backTurnData.geometry);

  const turningFrontMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 1.0,
    metalness: 0.0,
    specularIntensity: 0.05,
    envMapIntensity: 0.04,
    side: THREE.FrontSide,
  });
  const turningBackMaterial = new THREE.MeshPhysicalMaterial({
    roughness: 1.0,
    metalness: 0.0,
    specularIntensity: 0.05,
    envMapIntensity: 0.04,
    side: THREE.BackSide,
  });
  disposables.push(turningFrontMaterial, turningBackMaterial);

  const turningFrontMesh = new THREE.Mesh(frontTurnData.geometry, turningFrontMaterial);
  const turningBackMesh = new THREE.Mesh(backTurnData.geometry, turningBackMaterial);
  turningFrontMesh.castShadow = true;
  turningBackMesh.castShadow = true;
  turningFrontMesh.receiveShadow = true;
  turningBackMesh.receiveShadow = true;
  turningPageGroup.add(turningFrontMesh, turningBackMesh);
  turningPageGroup.visible = false;
  root.add(turningPageGroup);

  // 7. Invisible Raycast Proxy Meshes (layer 1) for closed diary clicking
  const hitClosedGeo = new THREE.BoxGeometry(coverW + 0.06, 0.28, coverH + 0.06);
  const hitPageGeo = new THREE.BoxGeometry(pageW, 0.08, pageH);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hitClosedGeo, hitPageGeo, hitMat);

  const hitClosedBox = new THREE.Mesh(hitClosedGeo, hitMat);
  hitClosedBox.position.set(coverW * 0.5, 0.14, 0);
  hitClosedBox.userData = { role: 'closed-diary' };
  hitClosedBox.layers.set(1);
  root.add(hitClosedBox);

  const hitLeftPage = new THREE.Mesh(hitPageGeo, hitMat);
  hitLeftPage.position.set(-0.012 - pageW * 0.5, coverThick + baseBlockThick * 0.6, 0);
  hitLeftPage.userData = { role: 'left-page' };
  hitLeftPage.layers.set(0);
  root.add(hitLeftPage);

  const hitRightPage = new THREE.Mesh(hitPageGeo, hitMat);
  hitRightPage.position.set(0.012 + pageW * 0.5, coverThick + baseBlockThick * 0.6, 0);
  hitRightPage.userData = { role: 'right-page' };
  hitRightPage.layers.set(0);
  root.add(hitRightPage);

  // 8. Composite Inkwell & Feather Quill Assembly
  const inkwellGroup = new THREE.Group();
  inkwellGroup.position.set(1.62, 0, -0.58);

  const glassInkMat = new THREE.MeshPhysicalMaterial({
    color: 0x11161b,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const inkCollarMat = new THREE.MeshPhysicalMaterial({
    color: 0xa48244,
    metalness: 0.9,
    roughness: 0.28,
  });
  const inkwellBaseGeo = new THREE.CylinderGeometry(0.09, 0.125, 0.12, 8);
  const inkwellNeckGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.04, 12);
  const inkwellPoolGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.01, 12);
  const inkPoolMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.08 });
  disposables.push(glassInkMat, inkCollarMat, inkwellBaseGeo, inkwellNeckGeo, inkwellPoolGeo, inkPoolMat);

  const inkBase = new THREE.Mesh(inkwellBaseGeo, glassInkMat);
  inkBase.position.y = 0.06;
  inkBase.castShadow = true;
  inkBase.receiveShadow = true;
  const inkNeck = new THREE.Mesh(inkwellNeckGeo, inkCollarMat);
  inkNeck.position.y = 0.135;
  inkNeck.castShadow = true;
  const inkPool = new THREE.Mesh(inkwellPoolGeo, inkPoolMat);
  inkPool.position.y = 0.152;
  inkwellGroup.add(inkBase, inkNeck, inkPool);
  root.add(inkwellGroup);

  // Feather Quill
  const quillGroup = new THREE.Group();
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.01, 0.18, -0.02),
    new THREE.Vector3(0.04, 0.42, -0.08),
    new THREE.Vector3(0.09, 0.68, -0.18),
  ]);
  const shaftGeo = new THREE.TubeGeometry(shaftCurve, 18, 0.007, 6, false);
  const nibGeo = new THREE.ConeGeometry(0.01, 0.065, 6);
  nibGeo.rotateX(Math.PI);

  const vaneShape = new THREE.Shape();
  vaneShape.moveTo(0, 0.14);
  vaneShape.quadraticCurveTo(0.065, 0.36, 0.035, 0.62);
  vaneShape.quadraticCurveTo(0.01, 0.72, -0.02, 0.64);
  vaneShape.quadraticCurveTo(-0.045, 0.42, 0, 0.14);
  const vaneGeo = new THREE.ShapeGeometry(vaneShape, 12);

  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xdfd8ca, roughness: 0.55 });
  const vaneMat = new THREE.MeshStandardMaterial({
    color: 0x16171b,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const nibMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2a15a,
    metalness: 0.94,
    roughness: 0.22,
  });
  disposables.push(shaftGeo, nibGeo, vaneGeo, shaftMat, vaneMat, nibMat);

  const nibMesh = new THREE.Mesh(nibGeo, nibMat);
  nibMesh.position.set(0, 0.032, 0);
  const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
  shaftMesh.castShadow = true;
  const vaneMesh = new THREE.Mesh(vaneGeo, vaneMat);
  vaneMesh.rotation.x = -0.25;
  vaneMesh.rotation.y = 0.2;
  vaneMesh.castShadow = true;

  quillGroup.add(nibMesh, shaftMesh, vaneMesh);
  quillGroup.position.set(1.62, 0.11, -0.58);
  quillGroup.rotation.set(0.22, -0.35, -0.18);
  root.add(quillGroup);

  // Quill smooth tracking vectors
  const quillTargetPos = new THREE.Vector3(1.62, 0.11, -0.58);
  const quillTargetRot = new THREE.Euler(0.22, -0.35, -0.18);

  const applyAppearance = (appearance: DiaryAppearanceSettings, texAnisotropy: number) => {
    const prevFront = frontLeatherTex;
    const prevBack = backLeatherTex;
    const prevEdge = pageEdgeTex;

    frontLeatherTex = createLeatherTextures(appearance, texAnisotropy, true);
    backLeatherTex = createLeatherTextures(appearance, texAnisotropy, false);
    pageEdgeTex = createPageEdgeTexture(appearance.pageColor, texAnisotropy);

    frontLeatherMat.map = frontLeatherTex.map;
    frontLeatherMat.normalMap = frontLeatherTex.normalMap;
    frontLeatherMat.roughnessMap = frontLeatherTex.roughnessMap;
    frontLeatherMat.clearcoat = appearance.coverCondition === 'pristine' ? 0.16 : 0.05;
    frontLeatherMat.needsUpdate = true;

    backLeatherMat.map = backLeatherTex.map;
    backLeatherMat.normalMap = backLeatherTex.normalMap;
    backLeatherMat.roughnessMap = backLeatherTex.roughnessMap;
    backLeatherMat.needsUpdate = true;

    pageEdgeMat.map = pageEdgeTex;
    pageEdgeMat.needsUpdate = true;
    pageBlockTopMat.color.set(appearance.pageColor);

    const showMetalCorners =
      appearance.decorativeDetails === 'brass-corners' ||
      appearance.decorativeDetails === 'silver-clasps';
    const trimHex =
      appearance.decorativeDetails === 'silver-clasps' ? 0xbec7cc : 0xb89652;
    metalTrimMat.color.setHex(trimHex);
    [...frontCorners, ...backCorners].forEach((c) => {
      c.visible = showMetalCorners;
    });

    const showRibs = appearance.spineDesign !== 'smooth-archival';
    spineRibs.forEach((r) => {
      r.visible = showRibs;
      r.material =
        appearance.spineDesign === 'gilded-bands' ? metalTrimMat : frontLeatherMat;
    });

    const sizeScale =
      appearance.pageSize === 'pocket'
        ? 0.88
        : appearance.pageSize === 'folio'
          ? 1.1
          : 1.0;
    root.scale.set(sizeScale, 1, sizeScale);

    prevFront.map.dispose();
    prevFront.normalMap.dispose();
    prevFront.roughnessMap.dispose();
    prevBack.map.dispose();
    prevBack.normalMap.dispose();
    prevBack.roughnessMap.dispose();
    prevEdge.dispose();
  };

  const updateQuillAppearance = (style: QuillStyle) => {
    if (style === 'swan-ivory') {
      vaneMat.color.setHex(0xe8e2d4);
      nibMat.color.setHex(0xd2d6db);
    } else if (style === 'owl-bronze') {
      vaneMat.color.setHex(0x4a3525);
      nibMat.color.setHex(0xb88642);
    } else {
      vaneMat.color.setHex(0x16171b);
      nibMat.color.setHex(0xc2a15a);
    }
  };

  let currentThickness = 1.0;

  const setOpenProgress = (t: number, thicknessScale: number) => {
    currentThickness = thicknessScale;
    const clamped = Math.min(1, Math.max(0, t));
    const smooth = clamped * clamped * (3 - 2 * clamped);
    const totalStack = baseBlockThick * thicknessScale;

    // Slide root so closed diary sits centered at x=0 and open spread sits centered at x=0
    root.position.x = -coverW * 0.5 * (1 - smooth);

    // Front cover opens from 0 to ~176 degrees around spine
    frontCoverPivot.rotation.z = smooth * (Math.PI - 0.045);
    frontCoverPivot.position.y = coverThick + totalStack * (1 - smooth);

    // Right page block holds all thickness when closed, splits in half when open
    const rightScaleY = THREE.MathUtils.lerp(1.0, 0.5, smooth) * thicknessScale;
    rightPageBlock.scale.y = rightScaleY;
    rightPageBlock.position.y = coverThick + (baseBlockThick * rightScaleY) * 0.5;

    const leftScaleY = Math.max(0.002, smooth * 0.5 * thicknessScale);
    leftPageBlock.visible = smooth > 0.12;
    leftPageBlock.scale.y = leftScaleY;
    leftPageBlock.position.y = coverThick + (baseBlockThick * leftScaleY) * 0.5;

    const rightTopY = coverThick + baseBlockThick * rightScaleY + 0.002;
    const leftTopY = coverThick + baseBlockThick * leftScaleY + 0.002;

    rightPageMesh.position.y = rightTopY;
    leftPageMesh.position.y = leftTopY;
    leftPageMesh.visible = smooth > 0.25;
    rightPageMesh.visible = smooth > 0.15;

    turningPageGroup.position.y = Math.max(leftTopY, rightTopY) + 0.002;

    // Keep spine cradling the stack
    spineGroup.position.y = coverThick + totalStack * 0.5 * (1 - smooth * 0.6);
    spineGroup.scale.set(1, 1, 1);

    hitClosedBox.visible = smooth < 0.3;
    hitLeftPage.visible = smooth >= 0.3;
    hitRightPage.visible = smooth >= 0.3;
  };

  const setTurnProgress = (t: number, active: boolean) => {
    turningPageGroup.visible = active;
    if (!active) return;
    const clamped = Math.min(1, Math.max(0, t));
    turningPageGroup.rotation.z = clamped * Math.PI;
    updateTurnGeometryBend(
      frontTurnData.geometry,
      frontTurnData.baseX,
      frontTurnData.baseZ,
      pageW,
      pageH,
      clamped,
      false,
    );
    updateTurnGeometryBend(
      backTurnData.geometry,
      backTurnData.baseX,
      backTurnData.baseZ,
      pageW,
      pageH,
      clamped,
      true,
    );
  };

  const updateQuillPose = (params: {
    enabled: boolean;
    isOpen: boolean;
    isWriting: boolean;
    targetSide: 'left' | 'right';
    caretUV: { u: number; v: number } | null;
    time: number;
    delta: number;
  }) => {
    quillGroup.visible = params.enabled;
    if (!params.enabled) return;

    const totalStack = baseBlockThick * currentThickness;
    const pageSurfaceY = coverThick + totalStack * 0.5 + 0.036;

    if (params.isOpen && params.isWriting && params.caretUV) {
      const localU = params.caretUV.u;
      const localV = 1 - params.caretUV.v;
      const worldX =
        params.targetSide === 'right'
          ? 0.02 + localU * pageW
          : -0.02 - (1 - localU) * pageW;
      const worldZ = (localV - 0.5) * pageH;
      const strokeOscX = Math.sin(params.time * 22) * 0.012;
      const strokeOscZ = Math.cos(params.time * 18) * 0.008;

      quillTargetPos.set(worldX + strokeOscX, pageSurfaceY + 0.005, worldZ + strokeOscZ);
      quillTargetRot.set(
        0.28 + Math.sin(params.time * 14) * 0.04,
        -0.45,
        -0.25 + Math.cos(params.time * 20) * 0.05,
      );
    } else {
      // Rest elegantly inside the inkwell
      quillTargetPos.set(1.62, 0.11, -0.58);
      quillTargetRot.set(0.22, -0.35, -0.18);
    }

    const dampFactor = 1 - Math.exp(-10 * params.delta);
    quillGroup.position.lerp(quillTargetPos, dampFactor);
    quillGroup.rotation.x = THREE.MathUtils.lerp(quillGroup.rotation.x, quillTargetRot.x, dampFactor);
    quillGroup.rotation.y = THREE.MathUtils.lerp(quillGroup.rotation.y, quillTargetRot.y, dampFactor);
    quillGroup.rotation.z = THREE.MathUtils.lerp(quillGroup.rotation.z, quillTargetRot.z, dampFactor);
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    frontLeatherTex.map.dispose();
    frontLeatherTex.normalMap.dispose();
    frontLeatherTex.roughnessMap.dispose();
    backLeatherTex.map.dispose();
    backLeatherTex.normalMap.dispose();
    backLeatherTex.roughnessMap.dispose();
    pageEdgeTex.dispose();
  };

  setOpenProgress(0, initialAppearance.diaryThickness);

  return {
    root,
    frontCoverPivot,
    backCoverGroup,
    spineGroup,
    leftPageBlock,
    rightPageBlock,
    leftPageMesh,
    rightPageMesh,
    turningPageGroup,
    turningFrontMesh,
    turningBackMesh,
    quillGroup,
    inkwellGroup,
    hitClosedBox,
    hitLeftPage,
    hitRightPage,
    leftPageMaterial,
    rightPageMaterial,
    turningFrontMaterial,
    turningBackMaterial,
    applyAppearance,
    updateQuillAppearance,
    setOpenProgress,
    setTurnProgress,
    updateQuillPose,
    dispose,
  };
}
