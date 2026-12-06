export type EntryAuthor = 'user' | 'tom';

export type LeatherTextureType = 'pebbled' | 'calfskin' | 'cracked' | 'aged-grain';
export type CoverCondition = 'pristine' | 'worn' | 'weathered';
export type SpineDesign = 'ribbed-classic' | 'smooth-archival' | 'gilded-bands';
export type PaperTextureType = 'laid-parchment' | 'vellum' | 'deckled-antique' | 'linen';
export type PageMarginPreset = 'compact' | 'balanced' | 'generous';
export type PageSizePreset = 'pocket' | 'standard' | 'folio';
export type DecorativeDetails = 'brass-corners' | 'silver-clasps' | 'blind-tooled' | 'minimal';

export type EnvironmentPresetId =
  | 'hogwarts-library'
  | 'slytherin-common-room'
  | 'abandoned-classroom'
  | 'candlelit-study'
  | 'ancient-stone-chamber'
  | 'dark-mysterious-room'
  | 'minimalist-dark';

export type CameraPerspective = 'writing' | 'closeup' | 'full' | 'inspect';

export type HogwartsHouse = 'Gryffindor' | 'Slytherin' | 'Ravenclaw' | 'Hufflepuff' | 'Unsorted';
export type WandWood = 'Ebony' | 'Yew' | 'Vine' | 'Mahogany' | 'Hawthorn' | 'English Oak' | 'Black Walnut';
export type WandCore = 'Dragon Heartstring' | 'Phoenix Feather' | 'Unicorn Hair' | 'Thestral Tail Hair' | 'Basilisk Horn';
export type WandLength = '11 inches' | '11½ inches' | '12 inches' | '12½ inches' | '12¾ inches' | '13 inches' | '13¼ inches' | '13½ inches';

export type HogwartsFont =
  | 'Marck Script'
  | 'La Belle Aurore'
  | 'Alex Brush'
  | 'Caveat'
  | 'Reenie Beanie'
  | 'IM Fell English'
  | 'Libre Baskerville'
  | 'Cormorant Garamond';

export type HandwritingFont = HogwartsFont;

export type QuillStyle = 'crow-black' | 'swan-ivory' | 'owl-bronze';
export type CursorMode = 'quill' | 'caret';
export type WritingTool = 'pen' | 'eraser' | 'pan';

export interface HandwritingPoint {
  x: number; // 0..1 across page width
  y: number; // 0..1 top-to-bottom of page
  p: number; // 0..1 pressure
  t: number; // relative ms timestamp
}

export interface HandwritingStroke {
  id: string;
  pageNumber: number;
  side: 'left' | 'right';
  color: string;
  width: number;
  opacity: number;
  points: HandwritingPoint[];
  createdAt: number;
}

export interface DissolvingStrokeBatch {
  id: string;
  strokes: HandwritingStroke[];
  startAt: number;
  durationMs: number;
}

export interface RewrittenWordFadeSpan {
  startChar: number;
  endChar: number;
  fadeStartAt: number;
  durationMs: number;
}

export interface StoredStroke {
  side: 'left' | 'right';
  color: string;
  width: number;
  opacity: number;
  pts: number[]; // flattened quantized [x*1000, y*1000, p*100, ...]
}

export interface WritingPenSettings {
  inkColor: string;
  strokeWidth: number;
  inkOpacity: number;
  ruledLines: boolean;
}

export type TomPersonalityPreset =
  | 'original'
  | 'mysterious'
  | 'conversational'
  | 'intellectual';

export type MemoryCategory =
  | 'interest'
  | 'person'
  | 'experience'
  | 'preference'
  | 'project'
  | 'fact';

export interface DiaryAppearanceSettings {
  presetName: string;
  leatherColor: string;
  leatherTexture: LeatherTextureType;
  coverCondition: CoverCondition;
  spineDesign: SpineDesign;
  pageColor: string;
  paperTexture: PaperTextureType;
  pageMargins: PageMarginPreset;
  pageSize: PageSizePreset;
  diaryThickness: number;
  cornerWear: number;
  decorativeDetails: DecorativeDetails;
}

export interface EnvironmentSettings {
  preset: EnvironmentPresetId;
  ambientBrightness: number;
  candleBrightness: number;
  lightTemperature: number;
  backgroundDarkness: number;
  shadowIntensity: number;
  particleDensity: number;
  atmosphericFog: number;
  depthOfField: number;
  cameraPerspective: CameraPerspective;
  animationSpeed: number;
  reducedMotion: boolean;
  fallback2D: boolean;
}

export interface TypographySettings {
  userFont: HandwritingFont;
  userFontSize: number;
  userInkColor: string;
  userLineSpacing: number;
  userAlignment: 'left' | 'justify';
  tomFont: HandwritingFont;
  tomFontSize: number;
  tomInkColor: string;
  tomLineSpacing: number;
  tomAlignment: 'left' | 'justify';
  writingSpeed: number;
  inkSpread: number;
  animationIntensity: number;
  magicalEffects: boolean;
  quillEnabled: boolean;
  quillStyle: QuillStyle;
  cursorMode: CursorMode;
}

export interface PersonalitySettings {
  preset: TomPersonalityPreset;
  responseLength: number;
  formality: number;
  intensity: number;
  mystery: number;
  questionFrequency: number;
  memoryReferenceFrequency: number;
  longTermMemoryEnabled: boolean;
}

export interface SoundSettings {
  masterMuted: boolean;
  masterVolume: number;
  ambientVolume: number;
  writingVolume: number;
  effectsVolume: number;
  musicVolume: number;
}

export interface DiarySettings {
  diaryAppearance: DiaryAppearanceSettings;
  environment: EnvironmentSettings;
  typography: TypographySettings;
  writingPen: WritingPenSettings;
  personality: PersonalitySettings;
  sound: SoundSettings;
  hogwartsHouse: HogwartsHouse;
  wandWood: WandWood;
  wandCore: WandCore;
  wandLength: WandLength;
  wandPerk: string;
}

export interface DiaryEntry {
  id: string;
  ownerId: string;
  author: EntryAuthor;
  content: string;
  pageNumber: number;
  spreadIndex: number;
  inkColor: string;
  fontFamily: string;
  wordCount: number;
  displayTimestamp: number;
  embedding?: number[];
  strokes?: StoredStroke[];
}

export interface DiaryMemory {
  id: string;
  ownerId: string;
  category: MemoryCategory;
  content: string;
  importance: number;
  sourceEntryId: string;
  embedding?: number[];
  updatedAtMs?: number;
}

export interface ConversationSummary {
  id: string;
  ownerId: string;
  summary: string;
  entryCount: number;
  topics: string[];
  updatedAtMs?: number;
}

export interface RetrievedContextItem {
  entryId: string;
  pageNumber: number;
  author: EntryAuthor;
  excerpt: string;
  score: number;
}

export interface PaginatedPage {
  pageNumber: number;
  spreadIndex: number;
  side: 'left' | 'right';
  segments: PageSegment[];
}

export interface PageSegment {
  entryId: string;
  author: EntryAuthor;
  text: string;
  displayTimestamp: number;
  inkColor: string;
  fontFamily: string;
  isFirstSegmentOfEntry: boolean;
  isLastSegmentOfEntry: boolean;
}

export type ActiveDrawer =
  | null
  | 'customize'
  | 'archive'
  | 'memory'
  | 'account'
  | 'house';
