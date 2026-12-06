import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPerspective,
  DiaryEntry,
  DiarySettings,
  DissolvingStrokeBatch,
  HandwritingStroke,
  RewrittenWordFadeSpan,
  WritingTool,
} from '../types/diary';
import { createDiaryModel, DiaryModelHandles } from './diaryModel';
import { createEnvironmentRig, EnvironmentRig } from './environments';
import { renderPageToCanvas } from './pageTextureRenderer';
import { createParchmentBaseCanvas } from './proceduralTextures';

export interface SceneCallbacks {
  onOpenDiary: () => void;
  onPageTurnComplete: (direction: 'next' | 'prev') => void;
  onStrokeStart: (side: 'left' | 'right', x: number, y: number, pressure: number) => void;
  onStrokeMove: (side: 'left' | 'right', x: number, y: number, pressure: number) => void;
  onStrokeEnd: () => void;
  onErasePoint: (side: 'left' | 'right', x: number, y: number) => void;
  onContextLostChange?: (lost: boolean) => void;
}

export interface PageRenderState {
  leftPageNumber: number;
  rightPageNumber: number;
  userStrokes: HandwritingStroke[];
  dissolvingBatches: DissolvingStrokeBatch[];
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
  isTomAnimating: boolean;
  tomRevealCharCount: number;
  archivedSpread?: {
    userEntry?: DiaryEntry | null;
    tomEntry?: DiaryEntry | null;
  } | null;
  writingTool: WritingTool;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camVec = new THREE.Vector3();
const _mouse = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const gpu = String(param || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class DiarySceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private diary: DiaryModelHandles;
  private envRig: EnvironmentRig;
  private raycaster: THREE.Raycaster;
  private isSoftwareGl: boolean;
  private anisotropy: number;

  private settings: DiarySettings;
  private callbacks: SceneCallbacks;
  private renderState: PageRenderState = {
    leftPageNumber: 1,
    rightPageNumber: 2,
    userStrokes: [],
    dissolvingBatches: [],
    userDissolveProgress: 0,
    visibleUserEntry: null,
    userTargetSide: 'left',
    userCursiveFadeIn: 0,
    userCursiveDissolve: 0,
    userWordFadeSpans: [],
    tomDissolveProgress: 0,
    tomFadeIn: 1,
    isInterpreting: false,
    visibleTomEntry: null,
    tomTargetSide: 'right',
    isTomAnimating: false,
    tomRevealCharCount: Infinity,
    archivedSpread: null,
    writingTool: 'pen',
  };

  private isOpen = false;
  private openProgress = 0;
  private targetOpenProgress = 0;

  private turnActive = false;
  private turnProgress = 0;
  private turnTarget = 0;
  private turnDirection: 'next' | 'prev' | null = null;
  private isDraggingPage = false;
  private dragStartX = 0;

  // Freehand pointer capture state
  private activeStrokePointerId: number | null = null;
  private activeStrokeSide: 'left' | 'right' = 'left';
  private activeEraserPointerId: number | null = null;
  private activeUserPenUV: { u: number; v: number } | null = null;
  private activeUserPenSide: 'left' | 'right' = 'left';

  private cameraTransitioning = false;
  private currentTomCaretUV: { u: number; v: number } | null = null;
  private currentTomCaretSide: 'left' | 'right' = 'right';
  private pageTremorBoost = 0;

  // Offscreen page canvases & textures
  private texW = 1024;
  private texH = 1400;
  private baseLeftParchment: HTMLCanvasElement;
  private baseRightParchment: HTMLCanvasElement;
  private leftCanvas: HTMLCanvasElement;
  private rightCanvas: HTMLCanvasElement;
  private turnFrontCanvas: HTMLCanvasElement;
  private turnBackCanvas: HTMLCanvasElement;
  private leftTexture: THREE.CanvasTexture;
  private rightTexture: THREE.CanvasTexture;
  private turnFrontTexture: THREE.CanvasTexture;
  private turnBackTexture: THREE.CanvasTexture;
  private pageDirty = true;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSettings: DiarySettings,
    callbacks: SceneCallbacks,
  ) {
    this.container = container;
    this.settings = structuredClone(initialSettings);
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    if (this.isSoftwareGl) {
      this.texW = 768;
      this.texH = 1050;
    }

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    this.camera.position.set(0.25, 2.35, 2.85);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 6.2;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.target.set(0, 0.12, 0.05);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
    });

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    this.envRig = createEnvironmentRig(
      this.scene,
      this.settings.environment,
      this.anisotropy,
      this.isSoftwareGl,
    );

    this.diary = createDiaryModel(this.settings.diaryAppearance, this.anisotropy);
    this.scene.add(this.diary.root);

    const ruled = this.settings.writingPen?.ruledLines ?? true;
    this.baseLeftParchment = createParchmentBaseCanvas(
      this.settings.diaryAppearance,
      'left',
      this.texW,
      this.texH,
      ruled,
    );
    this.baseRightParchment = createParchmentBaseCanvas(
      this.settings.diaryAppearance,
      'right',
      this.texW,
      this.texH,
      ruled,
    );

    this.leftCanvas = document.createElement('canvas');
    this.leftCanvas.width = this.texW;
    this.leftCanvas.height = this.texH;
    this.rightCanvas = document.createElement('canvas');
    this.rightCanvas.width = this.texW;
    this.rightCanvas.height = this.texH;
    this.turnFrontCanvas = document.createElement('canvas');
    this.turnFrontCanvas.width = this.texW;
    this.turnFrontCanvas.height = this.texH;
    this.turnBackCanvas = document.createElement('canvas');
    this.turnBackCanvas.width = this.texW;
    this.turnBackCanvas.height = this.texH;

    this.leftTexture = new THREE.CanvasTexture(this.leftCanvas);
    this.leftTexture.colorSpace = THREE.SRGBColorSpace;
    this.leftTexture.anisotropy = this.anisotropy;

    this.rightTexture = new THREE.CanvasTexture(this.rightCanvas);
    this.rightTexture.colorSpace = THREE.SRGBColorSpace;
    this.rightTexture.anisotropy = this.anisotropy;

    this.turnFrontTexture = new THREE.CanvasTexture(this.turnFrontCanvas);
    this.turnFrontTexture.colorSpace = THREE.SRGBColorSpace;
    this.turnFrontTexture.anisotropy = this.anisotropy;

    this.turnBackTexture = new THREE.CanvasTexture(this.turnBackCanvas);
    this.turnBackTexture.colorSpace = THREE.SRGBColorSpace;
    this.turnBackTexture.anisotropy = this.anisotropy;

    this.diary.leftPageMaterial.map = this.leftTexture;
    this.diary.rightPageMaterial.map = this.rightTexture;
    this.diary.turningFrontMaterial.map = this.turnFrontTexture;
    this.diary.turningBackMaterial.map = this.turnBackTexture;

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.applyCameraPreset(this.settings.environment.cameraPerspective, false);
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!this.disposed) {
          this.pageDirty = true;
        }
      });
    }
    this.tick();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.handleResize);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLostChange?.(false);
    this.pageDirty = true;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(300, this.container.clientWidth);
    const height = Math.max(300, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.applyCameraPreset(this.settings.environment.cameraPerspective, false);
  };

  private updateMouseFromEvent(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent) => {
    // Allow right-click / middle-click / secondary pointers for OrbitControls
    if (e.button !== 0) return;

    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    if (!this.isOpen) {
      const hits = this.raycaster.intersectObjects([this.diary.hitClosedBox], false);
      if (hits.length > 0) {
        this.callbacks.onOpenDiary();
      }
      return;
    }

    if (this.openProgress < 0.72) return;

    const hits = this.raycaster.intersectObjects(
      [this.diary.leftPageMesh, this.diary.rightPageMesh],
      false,
    );

    if (hits.length === 0) {
      // Clicking outside pages orbits camera naturally via OrbitControls
      return;
    }

    const hit = hits[0];
    if (!hit.uv) return;
    const role = hit.object.userData.role as string;
    const side: 'left' | 'right' = role === 'left-page' ? 'left' : 'right';
    const xNorm = THREE.MathUtils.clamp(hit.uv.x, 0.005, 0.995);
    const yNorm = THREE.MathUtils.clamp(1 - hit.uv.y, 0.005, 0.995);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;

    const tool = this.renderState.writingTool;

    if (tool === 'pen') {
      this.controls.enabled = false;
      this.cameraTransitioning = false;
      this.activeStrokePointerId = e.pointerId;
      this.activeStrokeSide = side;
      this.activeUserPenUV = { u: hit.uv.x, v: hit.uv.y };
      this.activeUserPenSide = side;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unavailable in synthetic environment
      }
      this.callbacks.onStrokeStart(side, xNorm, yNorm, pressure);
      return;
    }

    if (tool === 'eraser') {
      this.controls.enabled = false;
      this.cameraTransitioning = false;
      this.activeEraserPointerId = e.pointerId;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      this.callbacks.onErasePoint(side, xNorm, yNorm);
      return;
    }

    // Pan/Hand mode: allow drag-to-turn on outer margin, else OrbitControls orbits cleanly
    if (this.settings.environment.cameraPerspective !== 'inspect') {
      const nearRightOuter = side === 'right' && hit.uv.x > 0.86;
      const nearLeftOuter = side === 'left' && hit.uv.x < 0.14;
      if (nearRightOuter || nearLeftOuter) {
        this.isDraggingPage = true;
        this.dragStartX = e.clientX;
        this.turnActive = true;
        this.turnDirection = nearRightOuter ? 'next' : 'prev';
        this.turnProgress = nearRightOuter ? 0.04 : 0.96;
        this.turnTarget = this.turnProgress;
        this.controls.enabled = false;
        this.snapshotTurnFaces();
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.activeStrokePointerId === e.pointerId) {
      const targetMesh =
        this.activeStrokeSide === 'left'
          ? this.diary.leftPageMesh
          : this.diary.rightPageMesh;
      const events =
        typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      const list = events.length > 0 ? events : [e];

      for (const ce of list) {
        this.updateMouseFromEvent(ce);
        this.raycaster.setFromCamera(_mouse, this.camera);
        const hits = this.raycaster.intersectObject(targetMesh, false);
        if (hits.length > 0) {
          const hit = hits[0];
          const uv = hit.uv;
          if (uv) {
            const xNorm = THREE.MathUtils.clamp(uv.x, 0.005, 0.995);
            const yNorm = THREE.MathUtils.clamp(1 - uv.y, 0.005, 0.995);
            const pressure =
              ce.pointerType === 'pen' && ce.pressure > 0 ? ce.pressure : 0.5;
            this.activeUserPenUV = { u: uv.x, v: uv.y };
            this.activeUserPenSide = this.activeStrokeSide;
            this.callbacks.onStrokeMove(this.activeStrokeSide, xNorm, yNorm, pressure);
          }
        }
      }
      return;
    }

    if (this.activeEraserPointerId === e.pointerId) {
      this.updateMouseFromEvent(e);
      this.raycaster.setFromCamera(_mouse, this.camera);
      const hits = this.raycaster.intersectObjects(
        [this.diary.leftPageMesh, this.diary.rightPageMesh],
        false,
      );
      if (hits.length > 0) {
        const hit = hits[0];
        const uv = hit.uv;
        if (uv) {
          const side: 'left' | 'right' =
            hit.object.userData.role === 'left-page' ? 'left' : 'right';
          this.callbacks.onErasePoint(
            side,
            THREE.MathUtils.clamp(uv.x, 0.005, 0.995),
            THREE.MathUtils.clamp(1 - uv.y, 0.005, 0.995),
          );
        }
      }
      return;
    }

    if (this.isDraggingPage) {
      const dx = e.clientX - this.dragStartX;
      const span = Math.max(180, this.container.clientWidth * 0.34);
      if (this.turnDirection === 'next') {
        this.turnTarget = THREE.MathUtils.clamp(-dx / span, 0.02, 0.98);
      } else {
        this.turnTarget = THREE.MathUtils.clamp(1 - dx / span, 0.02, 0.98);
      }
      this.turnProgress = this.turnTarget;
      return;
    }

    // Hover cursor feedback
    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const targets = this.isOpen
      ? [this.diary.leftPageMesh, this.diary.rightPageMesh]
      : [this.diary.hitClosedBox];
    const hits = this.raycaster.intersectObjects(targets, false);

    if (hits.length > 0) {
      const hit = hits[0];
      const role = hit.object.userData.role as string;
      if (role === 'closed-diary') {
        this.renderer.domElement.style.cursor = 'pointer';
      } else if (this.renderState.writingTool === 'pen') {
        this.renderer.domElement.style.cursor = 'crosshair';
      } else if (this.renderState.writingTool === 'eraser') {
        this.renderer.domElement.style.cursor = 'cell';
      } else if (
        hit.uv &&
        ((role === 'right-page' && hit.uv.x > 0.86) ||
          (role === 'left-page' && hit.uv.x < 0.14))
      ) {
        this.renderer.domElement.style.cursor = 'grab';
      } else {
        this.renderer.domElement.style.cursor = 'grab';
      }
    } else {
      this.renderer.domElement.style.cursor = 'default';
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.activeStrokePointerId === e.pointerId) {
      this.activeStrokePointerId = null;
      this.activeUserPenUV = null;
      this.controls.enabled = true;
      try {
        if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      this.callbacks.onStrokeEnd();
      return;
    }

    if (this.activeEraserPointerId === e.pointerId) {
      this.activeEraserPointerId = null;
      this.controls.enabled = true;
      try {
        if (this.renderer.domElement.hasPointerCapture(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      return;
    }

    if (this.isDraggingPage) {
      this.isDraggingPage = false;
      this.controls.enabled = true;
      if (this.turnDirection === 'next') {
        if (this.turnProgress > 0.42) {
          this.turnTarget = 1;
        } else {
          this.turnTarget = 0;
          this.turnDirection = null;
        }
      } else if (this.turnDirection === 'prev') {
        if (this.turnProgress < 0.58) {
          this.turnTarget = 0;
        } else {
          this.turnTarget = 1;
          this.turnDirection = null;
        }
      }
    }
  };

  private snapshotTurnFaces() {
    const fCtx = this.turnFrontCanvas.getContext('2d')!;
    fCtx.clearRect(0, 0, this.texW, this.texH);
    fCtx.drawImage(this.rightCanvas, 0, 0);
    this.turnFrontTexture.needsUpdate = true;

    const bCtx = this.turnBackCanvas.getContext('2d')!;
    bCtx.clearRect(0, 0, this.texW, this.texH);
    bCtx.drawImage(this.leftCanvas, 0, 0);
    this.turnBackTexture.needsUpdate = true;
  }

  public setDiaryOpen(open: boolean) {
    this.isOpen = open;
    this.targetOpenProgress = open ? 1 : 0;
    if (open) {
      this.applyCameraPreset(this.settings.environment.cameraPerspective, true);
    } else {
      this.applyCameraPreset('full', true);
    }
  }

  public zoomCameraBy(factor: number) {
    this.cameraTransitioning = false;
    _camVec.subVectors(this.camera.position, this.controls.target);
    const dist = _camVec.length();
    const nextDist = THREE.MathUtils.clamp(
      dist * factor,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    _camVec.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(_camVec);
    this.controls.update();
  }

  public triggerPageTurn(direction: 'next' | 'prev') {
    if (!this.isOpen || this.turnActive) return;
    this.snapshotTurnFaces();
    this.turnActive = true;
    this.turnDirection = direction;
    this.turnProgress = direction === 'next' ? 0.01 : 0.99;
    this.turnTarget = direction === 'next' ? 1 : 0;
  }

  public triggerTomReaction(options: { candleFlicker?: boolean; pageTremor?: boolean }) {
    if (options.candleFlicker) {
      this.envRig.triggerMagicalReaction(1.1);
    }
    if (options.pageTremor && !this.settings.environment.reducedMotion) {
      this.pageTremorBoost = 1.0;
    }
  }

  public updateSettings(next: DiarySettings) {
    const appearanceChanged =
      JSON.stringify(next.diaryAppearance) !== JSON.stringify(this.settings.diaryAppearance);
    const ruledChanged =
      (next.writingPen?.ruledLines ?? true) !== (this.settings.writingPen?.ruledLines ?? true);
    const envChanged =
      JSON.stringify(next.environment) !== JSON.stringify(this.settings.environment);
    const perspectiveChanged =
      next.environment.cameraPerspective !== this.settings.environment.cameraPerspective;
    const quillChanged =
      next.typography.quillStyle !== this.settings.typography.quillStyle;

    this.settings = structuredClone(next);

    if (appearanceChanged || ruledChanged) {
      if (appearanceChanged) {
        this.diary.applyAppearance(this.settings.diaryAppearance, this.anisotropy);
      }
      const ruled = this.settings.writingPen?.ruledLines ?? true;
      this.baseLeftParchment = createParchmentBaseCanvas(
        this.settings.diaryAppearance,
        'left',
        this.texW,
        this.texH,
        ruled,
      );
      this.baseRightParchment = createParchmentBaseCanvas(
        this.settings.diaryAppearance,
        'right',
        this.texW,
        this.texH,
        ruled,
      );
      this.pageDirty = true;
    }

    if (envChanged) {
      this.envRig.updateSettings(this.settings.environment, this.anisotropy);
    }
    if (quillChanged) {
      this.diary.updateQuillAppearance(this.settings.typography.quillStyle);
    }
    if (perspectiveChanged && this.isOpen) {
      this.applyCameraPreset(this.settings.environment.cameraPerspective, true);
    }
    this.pageDirty = true;
  }

  public updatePageState(next: Partial<PageRenderState>) {
    this.renderState = { ...this.renderState, ...next };
    this.pageDirty = true;
  }

  public applyCameraPreset(perspective: CameraPerspective, animate = true) {
    const isNarrow = this.container.clientWidth < 768;
    const distScale = isNarrow ? 1.38 : 1.0;

    if (!this.isOpen) {
      _camTargetPos.set(0.35 * distScale, 2.25 * distScale, 2.75 * distScale);
      _camTargetLook.set(0, 0.14, 0.05);
    } else if (perspective === 'writing') {
      _camTargetPos.set(0, 2.42 * distScale, 0.92 * distScale);
      _camTargetLook.set(0, 0.1, 0.05);
    } else if (perspective === 'closeup') {
      _camTargetPos.set(-0.32, 1.62 * distScale, 0.76 * distScale);
      _camTargetLook.set(-0.32, 0.12, 0.05);
    } else if (perspective === 'full') {
      _camTargetPos.set(0.25 * distScale, 2.65 * distScale, 3.15 * distScale);
      _camTargetLook.set(0, 0.1, 0.04);
    } else {
      _camTargetPos.set(1.6 * distScale, 1.95 * distScale, 2.55 * distScale);
      _camTargetLook.set(0, 0.1, 0);
    }

    if (perspective === 'inspect') {
      this.controls.maxPolarAngle = Math.PI * 0.92;
      this.controls.minPolarAngle = 0.08;
    } else {
      this.controls.maxPolarAngle = Math.PI * 0.47;
      this.controls.minPolarAngle = 0.1;
    }

    if (!animate || this.settings.environment.reducedMotion) {
      this.camera.position.copy(_camTargetPos);
      this.controls.target.copy(_camTargetLook);
      this.controls.update();
      this.cameraTransitioning = false;
    } else {
      this.cameraTransitioning = true;
    }
  }

  private redrawPagesIfNeeded(time: number) {
    const nowMs = performance.now();
    const hasWordTransitions =
      this.renderState.dissolvingBatches.some(
        (b) => nowMs < b.startAt + b.durationMs + 50,
      ) ||
      this.renderState.userWordFadeSpans.some(
        (s) => nowMs < s.fadeStartAt + s.durationMs + 50,
      );

    const isContinuouslyAnimating =
      hasWordTransitions ||
      this.renderState.isTomAnimating ||
      this.renderState.isInterpreting ||
      (this.renderState.userDissolveProgress > 0 &&
        this.renderState.userDissolveProgress < 1) ||
      (this.renderState.userCursiveFadeIn > 0 &&
        this.renderState.userCursiveFadeIn < 1) ||
      (this.renderState.userCursiveDissolve > 0 &&
        this.renderState.userCursiveDissolve < 1) ||
      (this.renderState.tomFadeIn > 0 &&
        this.renderState.tomFadeIn < 1) ||
      (this.renderState.tomDissolveProgress > 0 &&
        this.renderState.tomDissolveProgress < 1);

    if (!this.pageDirty && !isContinuouslyAnimating) return;
    this.pageDirty = false;

    const leftStrokes = this.renderState.userStrokes.filter((s) => s.side === 'left');
    const rightStrokes = this.renderState.userStrokes.filter((s) => s.side === 'right');

    const leftRes = renderPageToCanvas({
      canvas: this.leftCanvas,
      baseParchment: this.baseLeftParchment,
      side: 'left',
      pageNumber: this.renderState.leftPageNumber,
      appearance: this.settings.diaryAppearance,
      typography: this.settings.typography,
      userStrokes: leftStrokes,
      dissolvingBatches: this.renderState.dissolvingBatches,
      userDissolveProgress: this.renderState.userDissolveProgress,
      isInterpreting: this.renderState.isInterpreting,
      visibleUserEntry: this.renderState.visibleUserEntry,
      userTargetSide: this.renderState.userTargetSide,
      userCursiveFadeIn: this.renderState.userCursiveFadeIn,
      userCursiveDissolve: this.renderState.userCursiveDissolve,
      userWordFadeSpans: this.renderState.userWordFadeSpans,
      visibleTomEntry: this.renderState.visibleTomEntry,
      tomTargetSide: this.renderState.tomTargetSide,
      isTomAnimating: this.renderState.isTomAnimating,
      tomRevealCharCount: this.renderState.tomRevealCharCount,
      tomFadeIn: this.renderState.tomFadeIn,
      tomDissolveProgress: this.renderState.tomDissolveProgress,
      archivedSpread: this.renderState.archivedSpread,
      inkPulsePhase: time,
    });
    this.leftTexture.needsUpdate = true;

    const rightRes = renderPageToCanvas({
      canvas: this.rightCanvas,
      baseParchment: this.baseRightParchment,
      side: 'right',
      pageNumber: this.renderState.rightPageNumber,
      appearance: this.settings.diaryAppearance,
      typography: this.settings.typography,
      userStrokes: rightStrokes,
      dissolvingBatches: this.renderState.dissolvingBatches,
      userDissolveProgress: this.renderState.userDissolveProgress,
      isInterpreting: this.renderState.isInterpreting,
      visibleUserEntry: this.renderState.visibleUserEntry,
      userTargetSide: this.renderState.userTargetSide,
      userCursiveFadeIn: this.renderState.userCursiveFadeIn,
      userCursiveDissolve: this.renderState.userCursiveDissolve,
      userWordFadeSpans: this.renderState.userWordFadeSpans,
      visibleTomEntry: this.renderState.visibleTomEntry,
      tomTargetSide: this.renderState.tomTargetSide,
      isTomAnimating: this.renderState.isTomAnimating,
      tomRevealCharCount: this.renderState.tomRevealCharCount,
      tomFadeIn: this.renderState.tomFadeIn,
      tomDissolveProgress: this.renderState.tomDissolveProgress,
      archivedSpread: this.renderState.archivedSpread,
      inkPulsePhase: time,
    });
    this.rightTexture.needsUpdate = true;

    if (this.renderState.isTomAnimating) {
      if (this.renderState.tomTargetSide === 'right' && rightRes.caretUV) {
        this.currentTomCaretUV = rightRes.caretUV;
        this.currentTomCaretSide = 'right';
      } else if (this.renderState.tomTargetSide === 'left' && leftRes.caretUV) {
        this.currentTomCaretUV = leftRes.caretUV;
        this.currentTomCaretSide = 'left';
      }
    } else {
      this.currentTomCaretUV = null;
    }
  }

  private tick = () => {
    if (this.disposed) return;

    const rawDelta = Math.min(0.05, this.clock.getDelta());
    const time = this.clock.elapsedTime;
    const animSpeed = this.settings.environment.animationSpeed || 1;

    // 1. Diary open/close hinge damping
    if (Math.abs(this.openProgress - this.targetOpenProgress) > 0.001) {
      if (this.settings.environment.reducedMotion) {
        this.openProgress = this.targetOpenProgress;
      } else {
        this.openProgress = THREE.MathUtils.damp(
          this.openProgress,
          this.targetOpenProgress,
          4.2 * animSpeed,
          rawDelta,
        );
      }
      this.diary.setOpenProgress(
        this.openProgress,
        this.settings.diaryAppearance.diaryThickness,
      );
    }

    // 2. Page turning physics
    if (this.turnActive && !this.isDraggingPage) {
      if (this.settings.environment.reducedMotion) {
        this.turnProgress = this.turnTarget;
      } else {
        this.turnProgress = THREE.MathUtils.damp(
          this.turnProgress,
          this.turnTarget,
          6.5 * animSpeed,
          rawDelta,
        );
      }
      this.diary.setTurnProgress(this.turnProgress, true);

      if (Math.abs(this.turnProgress - this.turnTarget) < 0.015) {
        this.turnActive = false;
        this.diary.setTurnProgress(0, false);
        if (this.turnDirection) {
          const dir = this.turnDirection;
          this.turnDirection = null;
          this.callbacks.onPageTurnComplete(dir);
        }
      }
    } else if (this.turnActive && this.isDraggingPage) {
      this.diary.setTurnProgress(this.turnProgress, true);
    }

    // 3. Subtle page tremor reaction
    if (this.pageTremorBoost > 0) {
      this.pageTremorBoost = Math.max(0, this.pageTremorBoost - rawDelta * 1.3);
      this.diary.root.rotation.y = Math.sin(time * 24) * 0.006 * this.pageTremorBoost;
    } else {
      this.diary.root.rotation.y = THREE.MathUtils.damp(
        this.diary.root.rotation.y,
        0,
        8,
        rawDelta,
      );
    }

    // 4. Camera transition damping
    if (this.cameraTransitioning) {
      const factor = 1 - Math.exp(-5.0 * animSpeed * rawDelta);
      this.camera.position.lerp(_camTargetPos, factor);
      this.controls.target.lerp(_camTargetLook, factor);
      if (
        this.camera.position.distanceTo(_camTargetPos) < 0.015 &&
        this.controls.target.distanceTo(_camTargetLook) < 0.015
      ) {
        this.cameraTransitioning = false;
      }
    }
    this.controls.update();

    // 5. Redraw parchment canvas textures
    this.redrawPagesIfNeeded(time);

    // 6. Animate Feather Quill (either follows user pen tip or Tom's emerging script)
    const isTomWritingNow = Boolean(this.renderState.isTomAnimating && this.currentTomCaretUV);
    const isUserWritingNow = Boolean(this.activeUserPenUV);
    this.diary.updateQuillPose({
      enabled: this.settings.typography.quillEnabled,
      isOpen: this.openProgress > 0.85,
      isWriting: isTomWritingNow || isUserWritingNow,
      targetSide: isUserWritingNow ? this.activeUserPenSide : this.currentTomCaretSide,
      caretUV: isUserWritingNow ? this.activeUserPenUV : this.currentTomCaretUV,
      time,
      delta: rawDelta,
    });

    // 7. Environment lighting & particles
    this.envRig.tick(time, rawDelta, this.settings.environment);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.leftTexture.dispose();
    this.rightTexture.dispose();
    this.turnFrontTexture.dispose();
    this.turnBackTexture.dispose();
    this.diary.dispose();
    this.envRig.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
