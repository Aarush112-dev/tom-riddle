import {
  DiaryAppearanceSettings,
  DiarySettings,
  EnvironmentPresetId,
  HogwartsHouse,
  PersonalitySettings,
  TomPersonalityPreset,
} from '../types/diary';

export const DEFAULT_DIARY_APPEARANCE: DiaryAppearanceSettings = {
  presetName: 'Tom Riddle 1943',
  leatherColor: '#141110',
  leatherTexture: 'pebbled',
  coverCondition: 'worn',
  spineDesign: 'ribbed-classic',
  pageColor: '#ecdab8',
  paperTexture: 'laid-parchment',
  pageMargins: 'balanced',
  pageSize: 'standard',
  diaryThickness: 1.0,
  cornerWear: 0.5,
  decorativeDetails: 'brass-corners',
};

export const DIARY_APPEARANCE_PRESETS: Record<string, DiaryAppearanceSettings> = {
  'Tom Riddle 1943': DEFAULT_DIARY_APPEARANCE,
  'Slytherin Heirloom': {
    presetName: 'Slytherin Heirloom',
    leatherColor: '#0e1814',
    leatherTexture: 'calfskin',
    coverCondition: 'pristine',
    spineDesign: 'gilded-bands',
    pageColor: '#e8e0c9',
    paperTexture: 'vellum',
    pageMargins: 'generous',
    pageSize: 'folio',
    diaryThickness: 1.15,
    cornerWear: 0.2,
    decorativeDetails: 'silver-clasps',
  },
  'Weathered Traveller': {
    presetName: 'Weathered Traveller',
    leatherColor: '#2a1c15',
    leatherTexture: 'cracked',
    coverCondition: 'weathered',
    spineDesign: 'ribbed-classic',
    pageColor: '#e1caa3',
    paperTexture: 'deckled-antique',
    pageMargins: 'compact',
    pageSize: 'pocket',
    diaryThickness: 0.9,
    cornerWear: 0.85,
    decorativeDetails: 'blind-tooled',
  },
  'Archival Minimalist': {
    presetName: 'Archival Minimalist',
    leatherColor: '#1c1b1d',
    leatherTexture: 'aged-grain',
    coverCondition: 'pristine',
    spineDesign: 'smooth-archival',
    pageColor: '#f0e6d2',
    paperTexture: 'linen',
    pageMargins: 'generous',
    pageSize: 'standard',
    diaryThickness: 1.0,
    cornerWear: 0.1,
    decorativeDetails: 'minimal',
  },
};

export interface EnvironmentPresetMeta {
  id: EnvironmentPresetId;
  name: string;
  subtitle: string;
  bgColor: string;
  fogColor: string;
  ambientColor: string;
  keyLightColor: string;
  rimLightColor: string;
  deskColor: string;
  candleCount: number;
  particleColor: string;
}

export const ENVIRONMENT_PRESETS: Record<EnvironmentPresetId, EnvironmentPresetMeta> = {
  'hogwarts-library': {
    id: 'hogwarts-library',
    name: 'Hogwarts Library',
    subtitle: 'Restricted oak alcoves & tall leaded moonlight',
    bgColor: '#0c0b0e',
    fogColor: '#131117',
    ambientColor: '#3d4560',
    keyLightColor: '#ffbe78',
    rimLightColor: '#7a94c9',
    deskColor: '#2c1c12',
    candleCount: 2,
    particleColor: '#f3d299',
  },
  'slytherin-common-room': {
    id: 'slytherin-common-room',
    name: 'Slytherin Common Room',
    subtitle: 'Submerged emerald depths & silver-trimmed stone',
    bgColor: '#070f0e',
    fogColor: '#0a1815',
    ambientColor: '#1c4239',
    keyLightColor: '#e8c48d',
    rimLightColor: '#3e8c77',
    deskColor: '#191d1b',
    candleCount: 2,
    particleColor: '#78ccb0',
  },
  'abandoned-classroom': {
    id: 'abandoned-classroom',
    name: 'Abandoned Classroom',
    subtitle: 'Dust-mote sunbeams & forgotten timber',
    bgColor: '#0f0e0d',
    fogColor: '#181613',
    ambientColor: '#4c4b47',
    keyLightColor: '#ffd7a1',
    rimLightColor: '#a8b6cc',
    deskColor: '#36271c',
    candleCount: 1,
    particleColor: '#e8dcc5',
  },
  'candlelit-study': {
    id: 'candlelit-study',
    name: 'Candlelit Wooden Study',
    subtitle: 'Chiaroscuro tallow flame & polished mahogany',
    bgColor: '#0b0806',
    fogColor: '#120c08',
    ambientColor: '#3a2c24',
    keyLightColor: '#ffaa58',
    rimLightColor: '#9c7858',
    deskColor: '#331c11',
    candleCount: 3,
    particleColor: '#ffcb85',
  },
  'ancient-stone-chamber': {
    id: 'ancient-stone-chamber',
    name: 'Ancient Stone Chamber',
    subtitle: 'Carved monoliths & subterranean chill',
    bgColor: '#090b0c',
    fogColor: '#0e1113',
    ambientColor: '#323c42',
    keyLightColor: '#f2b872',
    rimLightColor: '#668291',
    deskColor: '#222425',
    candleCount: 2,
    particleColor: '#b7c7cf',
  },
  'dark-mysterious-room': {
    id: 'dark-mysterious-room',
    name: 'Dark Mysterious Room',
    subtitle: 'Lone flame against unbroken shadow',
    bgColor: '#050506',
    fogColor: '#070709',
    ambientColor: '#1d1e24',
    keyLightColor: '#ffb366',
    rimLightColor: '#5c667d',
    deskColor: '#1a1614',
    candleCount: 1,
    particleColor: '#d9b578',
  },
  'minimalist-dark': {
    id: 'minimalist-dark',
    name: 'Minimalist Dark',
    subtitle: 'Calibrated obsidian studio spotlight',
    bgColor: '#0a0a0b',
    fogColor: '#0a0a0b',
    ambientColor: '#363a42',
    keyLightColor: '#f5e6d0',
    rimLightColor: '#8d9bb0',
    deskColor: '#161618',
    candleCount: 0,
    particleColor: '#c9c2b2',
  },
};

export const PERSONALITY_PRESETS: Record<TomPersonalityPreset, Omit<PersonalitySettings, 'longTermMemoryEnabled'>> = {
  original: {
    preset: 'original',
    responseLength: 0.32,
    formality: 0.72,
    intensity: 0.52,
    mystery: 0.65,
    questionFrequency: 0.55,
    memoryReferenceFrequency: 0.68,
  },
  mysterious: {
    preset: 'mysterious',
    responseLength: 0.25,
    formality: 0.8,
    intensity: 0.65,
    mystery: 0.9,
    questionFrequency: 0.65,
    memoryReferenceFrequency: 0.75,
  },
  conversational: {
    preset: 'conversational',
    responseLength: 0.42,
    formality: 0.56,
    intensity: 0.4,
    mystery: 0.42,
    questionFrequency: 0.7,
    memoryReferenceFrequency: 0.72,
  },
  intellectual: {
    preset: 'intellectual',
    responseLength: 0.58,
    formality: 0.84,
    intensity: 0.6,
    mystery: 0.55,
    questionFrequency: 0.48,
    memoryReferenceFrequency: 0.8,
  },
};

export const DEFAULT_SETTINGS: DiarySettings = {
  diaryAppearance: DEFAULT_DIARY_APPEARANCE,
  environment: {
    preset: 'candlelit-study',
    ambientBrightness: 0.58,
    candleBrightness: 0.95,
    lightTemperature: 0.25,
    backgroundDarkness: 0.72,
    shadowIntensity: 0.68,
    particleDensity: 0.45,
    atmosphericFog: 0.36,
    depthOfField: 0.08,
    cameraPerspective: 'writing',
    animationSpeed: 1.0,
    reducedMotion: false,
    fallback2D: false,
  },
  typography: {
    userFont: 'Caveat',
    userFontSize: 28,
    userInkColor: '#000000',
    userLineSpacing: 1.46,
    userAlignment: 'left',
    tomFont: 'Marck Script',
    tomFontSize: 28,
    tomInkColor: '#000000',
    tomLineSpacing: 1.48,
    tomAlignment: 'left',
    writingSpeed: 1.15,
    inkSpread: 0.35,
    animationIntensity: 0.75,
    magicalEffects: true,
    quillEnabled: true,
    quillStyle: 'crow-black',
    cursorMode: 'quill',
  },
  writingPen: {
    inkColor: '#000000',
    strokeWidth: 6.2,
    inkOpacity: 1.0,
    ruledLines: true,
  },
  personality: {
    ...PERSONALITY_PRESETS.original,
    longTermMemoryEnabled: true,
  },
  sound: {
    masterMuted: true,
    masterVolume: 0.6,
    ambientVolume: 0.5,
    writingVolume: 0.65,
    effectsVolume: 0.6,
    musicVolume: 0.32,
  },
  hogwartsHouse: 'Unsorted',
  wandWood: 'Yew',
  wandCore: 'Phoenix Feather',
  wandLength: '12 inches',
  wandPerk: 'Resilient Flame: Tom Riddle tests your resolve with deeper philosophical riddles.',
};

export interface HouseMeta {
  id: HogwartsHouse;
  name: string;
  mascot: string;
  colors: string[];
  motto: string;
  description: string;
  crestSymbol: string;
}

export const HOGWARTS_HOUSES: Record<Exclude<HogwartsHouse, 'Unsorted'>, HouseMeta> = {
  Slytherin: {
    id: 'Slytherin',
    name: 'Slytherin',
    mascot: 'Serpent',
    colors: ['#1a472a', '#c0c0c0'],
    motto: 'Cunning, Resourcefulness, Ambition',
    description: 'A house of ambitious minds who stop at nothing to achieve greatness.',
    crestSymbol: '🐍',
  },
  Gryffindor: {
    id: 'Gryffindor',
    name: 'Gryffindor',
    mascot: 'Lion',
    colors: ['#740001', '#dda15e'],
    motto: 'Daring, Nerve, Chivalry',
    description: 'Home to the daring of heart, where bravery outweighs caution.',
    crestSymbol: '🦁',
  },
  Ravenclaw: {
    id: 'Ravenclaw',
    name: 'Ravenclaw',
    mascot: 'Eagle',
    colors: ['#0e1a40', '#946b2d'],
    motto: 'Wit, Learning, Wisdom',
    description: 'A sanctuary for sharp minds, intellect, and profound curiosity.',
    crestSymbol: '🦅',
  },
  Hufflepuff: {
    id: 'Hufflepuff',
    name: 'Hufflepuff',
    mascot: 'Badger',
    colors: ['#ecb939', '#372e29'],
    motto: 'Dedication, Patience, Loyalty',
    description: 'Valuing hard work, dedication, patience, and unwavering fairness.',
    crestSymbol: '🦡',
  },
};

export const INK_SWATCHES = [
  { name: 'Pure Black Ink', hex: '#000000' },
  { name: 'Iron Gall Black', hex: '#120e0b' },
  { name: 'Deepest Obsidian', hex: '#0b0c0e' },
  { name: 'Dark Walnut', hex: '#2e1b10' },
  { name: 'Slytherin Pine', hex: '#10261d' },
  { name: 'Midnight Indigo', hex: '#141c33' },
  { name: 'Burgundy Wax', hex: '#4a1419' },
];

export const LEATHER_SWATCHES = [
  { name: 'Riddle Obsidian', hex: '#141110' },
  { name: 'Deepest Onyx', hex: '#0d0d0f' },
  { name: 'Serpent Forest', hex: '#0e1914' },
  { name: 'Oxblood Moroccans', hex: '#291013' },
  { name: 'Aged Umber', hex: '#2a1c14' },
  { name: 'Midnight Navy', hex: '#101520' },
];

export const PAGE_SWATCHES = [
  { name: 'Aged Cream', hex: '#ecdab8' },
  { name: 'Antique Vellum', hex: '#e2cea9' },
  { name: 'Ivory Parchment', hex: '#f2eadb' },
  { name: 'Weathered Tea', hex: '#d7be94' },
  { name: 'Moonlit Linen', hex: '#e8e3d6' },
];
