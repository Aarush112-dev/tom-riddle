import { motion } from 'motion/react';
import { ChevronRight, Sparkles } from 'lucide-react';
import { HogwartsHouse } from '../types/diary';

type SortedHouse = Exclude<HogwartsHouse, 'Unsorted'>;

interface ScenePalette {
  primary: string;
  secondary: string;
  brightAccent: string;
  windowGlow: string;
  bannerBg: string;
  wallTint: string;
  hearthGlow: string;
  banquetTitle: string;
  banquetLine: string;
  dormTitle: string;
  dormLine: string;
  bannerSubtitle: string;
  portalLabel: string;
}

const SCENE_PALETTES: Record<SortedHouse, ScenePalette> = {
  Slytherin: {
    primary: '#36c47a',
    secondary: '#c8f7dc',
    brightAccent: '#6bf2a8',
    windowGlow: 'rgba(34, 178, 102, 0.56)',
    bannerBg: '#114228',
    wallTint: '#0e2419',
    hearthGlow: '#39e68d',
    banquetTitle: 'Slytherin Table Celebrates',
    banquetLine:
      'Silver goblets rise across the Great Hall as Slytherin students clap and toast their newest heir…',
    dormTitle: 'Entering the Slytherin Dungeon · Beneath the Black Lake',
    dormLine:
      'The carved serpent stone wall slides open beneath the Black Lake into the emerald-lit Slytherin dormitories…',
    bannerSubtitle: 'AMBITION · CUNNING · PRIDE',
    portalLabel: 'Password Spoken · Dungeon Stone Wall',
  },
  Gryffindor: {
    primary: '#eb524d',
    secondary: '#ffd978',
    brightAccent: '#ff8f59',
    windowGlow: 'rgba(224, 62, 52, 0.54)',
    bannerBg: '#6b1717',
    wallTint: '#2b1210',
    hearthGlow: '#ff9642',
    banquetTitle: 'Gryffindor Table Erupts in Cheers',
    banquetLine:
      'Gryffindor students leap from their benches, waving scarlet scarves and clapping beneath bursts of gold…',
    dormTitle: 'Entering Gryffindor Tower · Past the Fat Lady’s Portrait',
    dormLine:
      'The Fat Lady’s gilded portrait swings wide, welcoming you into the roaring scarlet hearth and tower dorms…',
    bannerSubtitle: 'DARING · NERVE · CHIVALRY',
    portalLabel: 'Password Spoken · The Fat Lady’s Portrait',
  },
  Ravenclaw: {
    primary: '#6298ff',
    secondary: '#dbe8ff',
    brightAccent: '#99c2ff',
    windowGlow: 'rgba(68, 122, 238, 0.56)',
    bannerBg: '#162d61',
    wallTint: '#0f1b38',
    hearthGlow: '#8ab8ff',
    banquetTitle: 'Ravenclaw Table Applauds in Unison',
    banquetLine:
      'Clapping echoes under the starry ceiling as enchanted books flutter and bronze goblets salute Ravenclaw…',
    dormTitle: 'Entering Ravenclaw Tower · Starlit Observatory & Dorms',
    dormLine:
      'The bronze eagle door parts inward, revealing Rowena’s marble statue, starry dome, and tower dormitories…',
    bannerSubtitle: 'WIT · LEARNING · WISDOM',
    portalLabel: 'Riddle Answered · Bronze Eagle Door',
  },
  Hufflepuff: {
    primary: '#f0c048',
    secondary: '#fff0b3',
    brightAccent: '#ffd86b',
    windowGlow: 'rgba(232, 174, 42, 0.52)',
    bannerBg: '#523b11',
    wallTint: '#261c0b',
    hearthGlow: '#ffca57',
    banquetTitle: 'Hufflepuff Table Rises in Warm Applause',
    banquetLine:
      'Warm cheers, clapping hands, and raised golden tankards sweep along the Hufflepuff banquet table…',
    dormTitle: 'Entering the Hufflepuff Basement · Sunlit Sanctuary',
    dormLine:
      'Beside the cider barrels, the round oak cellar door swings open into the cozy, plant-filled Hufflepuff dorms…',
    bannerSubtitle: 'LOYALTY · PATIENCE · FAIRNESS',
    portalLabel: 'Barrel Rhythm Tapped · Oak Cellar Portal',
  },
};

const FLOATING_CANDLES = [
  { x: 76, y: 50, h: 20, delay: 0 },
  { x: 162, y: 34, h: 24, delay: 0.4 },
  { x: 254, y: 56, h: 18, delay: 0.9 },
  { x: 506, y: 52, h: 19, delay: 0.2 },
  { x: 598, y: 36, h: 23, delay: 0.7 },
  { x: 684, y: 54, h: 21, delay: 1.1 },
];

const BANQUET_STUDENTS = [
  { x: 96, y: 248, delay: 0.04, role: 'clap' as const },
  { x: 174, y: 242, delay: 0.14, role: 'goblet' as const },
  { x: 252, y: 246, delay: 0.22, role: 'clap' as const },
  { x: 332, y: 240, delay: 0.08, role: 'scarf' as const },
  { x: 428, y: 240, delay: 0.18, role: 'goblet' as const },
  { x: 508, y: 246, delay: 0.1, role: 'clap' as const },
  { x: 586, y: 242, delay: 0.25, role: 'scarf' as const },
  { x: 664, y: 248, delay: 0.12, role: 'clap' as const },
];

const BANQUET_PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  x: 78 + ((i * 31) % 604),
  startY: 232 + (i % 3) * 14,
  driftX: (i % 2 === 0 ? 1 : -1) * (12 + (i % 5) * 6),
  delay: (i % 6) * 0.18,
  dur: 2.1 + (i % 3) * 0.4,
  size: i % 3 === 0 ? 5.5 : 3.6,
}));

function BannerHouseCrest({ house, color }: { house: SortedHouse; color: string }) {
  if (house === 'Slytherin') {
    return (
      <path
        d="M391 52 C376 46 367 54 367 62 C367 71 393 70 393 80 C393 88 377 93 367 87 M392 53 L399 49"
        stroke={color}
        strokeWidth="3.8"
        strokeLinecap="round"
        fill="none"
      />
    );
  }
  if (house === 'Gryffindor') {
    return (
      <path
        d="M380 48 V90 M369 62 H391 M374 90 H386 M375 51 L380 44 L385 51"
        stroke={color}
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    );
  }
  if (house === 'Ravenclaw') {
    return (
      <path
        d="M358 70 C366 56 374 56 380 66 C386 56 394 56 402 70 M366 81 C372 75 376 75 380 82 C384 75 388 75 394 81 M380 48 L385 56 L380 62 L375 56 Z"
        stroke={color}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    );
  }
  return (
    <path
      d="M366 53 H394 L389 72 C388 77 384 80 380 80 C376 80 372 77 371 72 Z M380 80 V91 M371 91 H389"
      stroke={color}
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

export function BanquetApplauseScene({
  house,
  reducedMotion,
  onNextAct,
  onSkipToNext,
}: {
  house: SortedHouse;
  reducedMotion: boolean;
  onNextAct: () => void;
  onSkipToNext: () => void;
}) {
  const pal = SCENE_PALETTES[house];

  return (
    <motion.div
      key={`banquet-${house}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45 }}
      className="relative overflow-hidden border-2 bg-[#0c0a08] shadow-2xl"
      style={{ borderColor: pal.primary }}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden">
        <svg
          viewBox="0 0 760 420"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-label={`Great Hall Banquet cheering for ${house}`}
        >
          <defs>
            <linearGradient id={`hallSky-${house}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090d1c" />
              <stop offset="52%" stopColor={pal.wallTint} />
              <stop offset="100%" stopColor="#140e0a" />
            </linearGradient>
            <radialGradient id={`hallGlow-${house}`} cx="50%" cy="40%" r="58%">
              <stop offset="0%" stopColor={pal.windowGlow} />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
            <linearGradient id="oakBanquetTableBright" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#69452a" />
              <stop offset="100%" stopColor="#321e10" />
            </linearGradient>
          </defs>

          {/* Lit Great Hall Walls & Enchanted Ceiling */}
          <rect width="760" height="420" fill={`url(#hallSky-${house})`} />
          <rect width="760" height="420" fill={`url(#hallGlow-${house})`} />

          {/* Night Stars + House Sky Accent */}
          {[
            [64, 24], [142, 18], [228, 30], [312, 16], [448, 20], [534, 28], [622, 19], [704, 26],
            [116, 44], [390, 42], [652, 48],
          ].map(([sx, sy], idx) => (
            <circle key={idx} cx={sx} cy={sy} r={idx % 2 === 0 ? 1.8 : 1.2} fill="#fff3d1" opacity="0.82" />
          ))}

          {house === 'Ravenclaw' && (
            <g stroke="#a6c8ff" strokeOpacity="0.48" strokeWidth="1.3">
              <line x1="142" y1="18" x2="228" y2="30" />
              <line x1="228" y1="30" x2="312" y2="16" />
              <line x1="448" y1="20" x2="534" y2="28" />
              <line x1="534" y1="28" x2="622" y2="19" />
            </g>
          )}

          {/* Bright Gothic Arched Windows */}
          {[72, 202, 558, 688].map((wx, idx) => (
            <g key={idx}>
              <path
                d={`M${wx - 36} 252 V116 Q${wx} 68 ${wx + 36} 116 V252 Z`}
                fill="#121826"
                stroke="#5b4938"
                strokeWidth="3.5"
              />
              <path
                d={`M${wx - 29} 246 V120 Q${wx} 78 ${wx + 29} 120 V246 Z`}
                fill={pal.windowGlow}
                opacity="0.82"
              />
              <line x1={wx} y1="94" x2={wx} y2="246" stroke="#241c15" strokeWidth="2.2" />
              <line x1={wx - 29} y1="168" x2={wx + 29} y2="168" stroke="#241c15" strokeWidth="2.2" />
            </g>
          ))}

          {/* Floating Wax Candles */}
          {FLOATING_CANDLES.map((c, idx) => (
            <motion.g
              key={idx}
              animate={reducedMotion ? undefined : { y: [-5, 5, -5] }}
              transition={{ duration: 2.6 + idx * 0.25, delay: c.delay, repeat: Infinity, ease: 'easeInOut' }}
            >
              <circle cx={c.x} cy={c.y - 6} r="18" fill="#ffd97d" opacity="0.28" />
              <rect x={c.x - 3.5} y={c.y} width="7" height={c.h} rx="1.5" fill="#faf0dc" />
              <ellipse cx={c.x} cy={c.y - 6} rx="3" ry="5.5" fill="#ffcf5c" />
              <ellipse cx={c.x} cy={c.y - 5} rx="1.5" ry="2.8" fill="#ffffff" />
            </motion.g>
          ))}

          {/* Grand House Banner Unfurling */}
          <motion.g
            initial={reducedMotion ? false : { scaleY: 0.08, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: '380px 24px' }}
          >
            <line x1="296" y1="24" x2="464" y2="24" stroke="#e5c178" strokeWidth="5" strokeLinecap="round" />
            <path
              d={
                house === 'Slytherin'
                  ? 'M308 26 H452 V170 L416 190 L380 212 L344 190 L308 170 Z'
                  : house === 'Ravenclaw'
                    ? 'M308 26 H452 V194 L380 172 L308 194 Z'
                    : 'M308 26 H452 V182 L380 210 L308 182 Z'
              }
              fill={pal.bannerBg}
              stroke="#e5c178"
              strokeWidth="3"
            />
            <BannerHouseCrest house={house} color={pal.secondary} />
            <text
              x="380"
              y="126"
              textAnchor="middle"
              fill="#fff8e8"
              fontSize="21"
              fontWeight="700"
              letterSpacing="2.5"
              style={{ fontFamily: 'serif' }}
            >
              {house.toUpperCase()}
            </text>
            <text
              x="380"
              y="148"
              textAnchor="middle"
              fill={pal.secondary}
              fontSize="9"
              fontWeight="600"
              letterSpacing="1.8"
            >
              {pal.bannerSubtitle}
            </text>
          </motion.g>

          {/* High-Contrast Clapping & Cheering Students in House Colors */}
          {BANQUET_STUDENTS.map((st, idx) => {
            const jumpAmp = house === 'Gryffindor' ? -12 : house === 'Slytherin' ? -5 : -8;
            const useGoblet =
              st.role === 'goblet' || (house === 'Slytherin' && idx % 3 === 1);
            const useScarf = st.role === 'scarf' && (house === 'Gryffindor' || house === 'Hufflepuff');

            return (
              <motion.g
                key={idx}
                animate={reducedMotion ? undefined : { y: [0, jumpAmp, 0, jumpAmp * 0.55, 0] }}
                transition={{
                  duration: house === 'Gryffindor' ? 0.7 : 0.9,
                  delay: st.delay,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              >
                {/* Warm Lit Face & Hair */}
                <circle cx={st.x} cy={st.y - 34} r="12" fill="#d9ad87" stroke="#5e432c" strokeWidth="1.2" />
                <path d={`M${st.x - 12} ${st.y - 36} Q${st.x} ${st.y - 50} ${st.x + 12} ${st.y - 36} Z`} fill="#2b1e16" />

                {/* Wizard Robes with Clear House Trim */}
                <path
                  d={`M${st.x - 21} ${st.y + 22} L${st.x - 15} ${st.y - 19} Q${st.x} ${st.y - 23} ${st.x + 15} ${st.y - 19} L${st.x + 21} ${st.y + 22} Z`}
                  fill="#1f1a18"
                  stroke={pal.primary}
                  strokeWidth="1.8"
                />
                {/* Crisp White Collar & Bright House Tie */}
                <polygon points={`${st.x - 7},${st.y - 21} ${st.x + 7},${st.y - 21} ${st.x},${st.y - 11}`} fill="#f5efe2" />
                <path d={`M${st.x - 3.5} ${st.y - 18} L${st.x + 3.5} ${st.y - 18} L${st.x + 2.5} ${st.y + 4} L${st.x - 2.5} ${st.y + 4} Z`} fill={pal.primary} />

                {useGoblet ? (
                  <motion.g
                    animate={reducedMotion ? undefined : { rotate: [-8, 11, -8] }}
                    transition={{ duration: 0.65, delay: st.delay, repeat: Infinity }}
                    style={{ transformOrigin: `${st.x + 14}px ${st.y - 14}px` }}
                  >
                    <line
                      x1={st.x + 14}
                      y1={st.y - 14}
                      x2={st.x + 23}
                      y2={st.y - 47}
                      stroke="#2a221e"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                    />
                    <circle cx={st.x + 23} cy={st.y - 47} r="4.5" fill="#e2b996" />
                    <path
                      d={`M${st.x + 17} ${st.y - 58} H${st.x + 29} L${st.x + 25} ${st.y - 47} H${st.x + 21} Z`}
                      fill={house === 'Slytherin' ? '#e3eef5' : '#ffd269'}
                      stroke="#7a5e29"
                      strokeWidth="1"
                    />
                  </motion.g>
                ) : useScarf ? (
                  <motion.g
                    animate={reducedMotion ? undefined : { rotate: [-15, 18, -15] }}
                    transition={{ duration: 0.55, delay: st.delay, repeat: Infinity }}
                    style={{ transformOrigin: `${st.x - 14}px ${st.y - 14}px` }}
                  >
                    <line
                      x1={st.x - 14}
                      y1={st.y - 14}
                      x2={st.x - 22}
                      y2={st.y - 48}
                      stroke="#2a221e"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <circle cx={st.x - 22} cy={st.y - 48} r="4.5" fill="#e2b996" />
                    <path
                      d={`M${st.x - 23} ${st.y - 50} Q${st.x - 36} ${st.y - 56} ${st.x - 30} ${st.y - 32}`}
                      stroke={pal.primary}
                      strokeWidth="6"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </motion.g>
                ) : (
                  /* Clearly Visible Clapping Arms & Lit Hands + Bright Clap Ripple */
                  <>
                    <motion.g
                      animate={reducedMotion ? undefined : { x: [0, 7, 0] }}
                      transition={{ duration: 0.34, delay: st.delay, repeat: Infinity }}
                    >
                      <line
                        x1={st.x - 16}
                        y1={st.y - 12}
                        x2={st.x - 9}
                        y2={st.y - 30}
                        stroke="#2e2520"
                        strokeWidth="6"
                        strokeLinecap="round"
                      />
                      <circle cx={st.x - 9} cy={st.y - 31} r="4.5" fill="#efc7a5" />
                    </motion.g>
                    <motion.g
                      animate={reducedMotion ? undefined : { x: [0, -7, 0] }}
                      transition={{ duration: 0.34, delay: st.delay, repeat: Infinity }}
                    >
                      <line
                        x1={st.x + 16}
                        y1={st.y - 12}
                        x2={st.x + 9}
                        y2={st.y - 30}
                        stroke="#2e2520"
                        strokeWidth="6"
                        strokeLinecap="round"
                      />
                      <circle cx={st.x + 9} cy={st.y - 31} r="4.5" fill="#efc7a5" />
                    </motion.g>
                    {!reducedMotion && (
                      <motion.circle
                        cx={st.x}
                        cy={st.y - 33}
                        r="8"
                        stroke={pal.secondary}
                        strokeWidth="2"
                        fill="none"
                        animate={{ scale: [0.35, 1.7], opacity: [1, 0] }}
                        transition={{ duration: 0.34, delay: st.delay, repeat: Infinity }}
                      />
                    )}
                  </>
                )}
              </motion.g>
            );
          })}

          {/* Bright Oak Banquet Table & House Runner */}
          <rect x="40" y="266" width="680" height="20" rx="2" fill="url(#oakBanquetTableBright)" stroke="#8c6240" strokeWidth="1.5" />
          <rect x="32" y="286" width="696" height="134" fill="#1e140d" />
          <rect x="40" y="286" width="680" height="10" fill="#3a2416" />
          <rect x="70" y="268" width="620" height="6" fill={pal.primary} opacity="0.88" />

          {/* Lit Banquet Candlesticks & Goblets */}
          {[138, 288, 472, 622].map((tx, idx) => (
            <g key={idx}>
              <rect x={tx - 2.5} y="244" width="5" height="22" fill={house === 'Slytherin' ? '#c8d6e0' : '#e8c474'} />
              <ellipse cx={tx} cy="240" rx="3.5" ry="6" fill={house === 'Slytherin' ? '#9effc8' : '#ffe082'} />
              <circle cx={tx} cy="240" r="14" fill={house === 'Slytherin' ? '#4de394' : '#ffd976'} opacity="0.28" />
            </g>
          ))}
          {[102, 220, 355, 405, 540, 660].map((gx, idx) => (
            <path
              key={idx}
              d={`M${gx - 5.5} 254 H${gx + 5.5} L${gx + 2.5} 266 H${gx - 2.5} Z`}
              fill={house === 'Slytherin' ? '#c8d6e0' : '#e0b865'}
            />
          ))}

          {/* Celebratory Sparks / Flying Pages */}
          {!reducedMotion &&
            BANQUET_PARTICLES.map((cf) =>
              house === 'Ravenclaw' ? (
                <motion.rect
                  key={cf.id}
                  x={cf.x}
                  y={cf.startY}
                  width="7"
                  height="9"
                  rx="1"
                  fill={cf.id % 2 === 0 ? '#e8f0ff' : '#96bdff'}
                  initial={{ opacity: 0, y: 0, x: 0, rotate: 0 }}
                  animate={{
                    opacity: [0, 0.95, 0],
                    y: -175,
                    x: cf.driftX * 1.4,
                    rotate: cf.id % 2 === 0 ? 50 : -50,
                  }}
                  transition={{
                    duration: cf.dur,
                    delay: cf.delay,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              ) : (
                <motion.circle
                  key={cf.id}
                  cx={cf.x}
                  cy={cf.startY}
                  r={cf.size}
                  fill={cf.id % 2 === 0 ? pal.brightAccent : pal.secondary}
                  initial={{ opacity: 0, y: 0, x: 0 }}
                  animate={{
                    opacity: [0, 1, 0],
                    y: -170,
                    x: cf.driftX,
                  }}
                  transition={{
                    duration: cf.dur,
                    delay: cf.delay,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                />
              ),
            )}
        </svg>

        {/* Top Scene Title & Controls */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-4">
          <div
            className="flex items-center gap-2 border bg-[#0e0b09]/90 px-3.5 py-1.5 text-xs font-medium text-[#f8ecd2] backdrop-blur-sm"
            style={{ borderColor: pal.primary }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: pal.secondary }} />
            <span>Act I · {pal.banquetTitle}</span>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onNextAct}
              className="flex items-center gap-1 border border-[#c4a872]/60 bg-[#1a140e]/92 px-3 py-1.5 text-[11px] font-medium text-[#f5ebd6] backdrop-blur-sm transition-colors hover:bg-[#2a2015]"
            >
              <span>Enter Dormitory</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onSkipToNext}
              className="border border-[#c4a872]/30 bg-[#0e0b09]/88 px-3 py-1.5 text-[11px] text-[#cbb893] backdrop-blur-sm transition-colors hover:border-[#c4a872]/70 hover:text-white"
            >
              Skip
            </button>
          </div>
        </div>

        {/* Bottom Caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-6 pt-12 pb-5 text-center">
          <p className="font-serif text-base italic text-[#fff4dc] md:text-lg">
            {pal.banquetLine}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

function SlytherinDungeonInterior({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <g>
      <rect width="760" height="420" fill="#071810" />
      <radialGradient id="slytherinLakeGlowBright" cx="50%" cy="42%" r="64%">
        <stop offset="0%" stopColor="#28b56d" stopOpacity="0.6" />
        <stop offset="100%" stopColor="#06110b" stopOpacity="0.96" />
      </radialGradient>
      <rect width="760" height="420" fill="url(#slytherinLakeGlowBright)" />

      {/* Gothic Vault Ribs */}
      <path d="M78 420 V112 Q380 -14 682 112 V420 Z" fill="#0c2217" stroke="#315e46" strokeWidth="5" />
      <path d="M168 420 V138 Q380 32 592 138 V420" fill="none" stroke="#254c38" strokeWidth="3" />

      {/* Tall Underwater Black Lake Windows with Slanted Sunbeams, Seaweed & Swimming Fish */}
      {[184, 576].map((wx, idx) => (
        <g key={idx}>
          <path
            d={`M${wx - 50} 268 V120 Q${wx} 64 ${wx + 50} 120 V268 Z`}
            fill="#126646"
            stroke="#52916f"
            strokeWidth="4"
          />
          {/* Underwater Light Shaft */}
          <polygon
            points={`${wx - 22},95 ${wx + 18},95 ${wx + 44},265 ${wx - 38},265`}
            fill="#7af5b8"
            opacity="0.16"
          />
          {/* Swaying Kelp / Seaweed */}
          <motion.path
            d={`M${wx - 22} 266 Q${wx - 32} 215 ${wx - 16} 170 T${wx - 24} 122`}
            stroke="#1e8a5c"
            strokeWidth="4.5"
            strokeLinecap="round"
            fill="none"
            animate={reducedMotion ? undefined : { d: [`M${wx - 22} 266 Q${wx - 32} 215 ${wx - 16} 170 T${wx - 24} 122`, `M${wx - 22} 266 Q${wx - 12} 215 ${wx - 26} 170 T${wx - 14} 122`, `M${wx - 22} 266 Q${wx - 32} 215 ${wx - 16} 170 T${wx - 24} 122`] }}
            transition={{ duration: 3.5, repeat: Infinity }}
          />
          {/* Swimming Silver Fish Silhouette */}
          <motion.path
            d={`M${wx - 26} ${158 + idx * 24} Q${wx - 14} ${151 + idx * 24} ${wx - 4} ${158 + idx * 24} Q${wx - 14} ${165 + idx * 24} ${wx - 26} ${158 + idx * 24} M${wx - 26} ${158 + idx * 24} L${wx - 33} ${153 + idx * 24} V${163 + idx * 24} Z`}
            fill="#b6f7d6"
            opacity="0.65"
            animate={reducedMotion ? undefined : { x: [0, 38, 0] }}
            transition={{ duration: 4.2 + idx * 0.7, repeat: Infinity, ease: 'easeInOut' }}
          />
          <line x1={wx} y1="84" x2={wx} y2="268" stroke="#1f3b2c" strokeWidth="2.5" />
          <line x1={wx - 48} y1="184" x2={wx + 48} y2="184" stroke="#1f3b2c" strokeWidth="2" />
        </g>
      ))}
      <motion.path
        d="M144 232 Q178 182 218 144"
        stroke="#06291b"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
        animate={reducedMotion ? undefined : { x: [-8, 10, -8], opacity: [0.55, 0.9, 0.55] }}
        transition={{ duration: 3.4, repeat: Infinity }}
      />

      {/* Serpentine Carved Stone Fireplace */}
      <path d="M300 320 V198 Q380 168 460 198 V320 Z" fill="#1d3629" stroke="#629e7e" strokeWidth="3.5" />
      <path d="M324 320 V228 Q380 204 436 228 V320 Z" fill="#06120b" />
      {/* Carved Twin Serpents on Mantel Pillars */}
      <path d="M312 312 C304 282 320 264 312 232" stroke="#5ad494" strokeWidth="2.5" fill="none" />
      <path d="M448 312 C456 282 440 264 448 232" stroke="#5ad494" strokeWidth="2.5" fill="none" />
      <motion.path
        d="M344 319 Q364 242 380 278 Q396 236 416 319 Z"
        fill="#39f095"
        animate={reducedMotion ? undefined : { scaleY: [0.9, 1.16, 0.94] }}
        transition={{ duration: 0.72, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />
      <motion.path
        d="M362 319 Q380 260 398 319 Z"
        fill="#ebfff4"
        animate={reducedMotion ? undefined : { scaleY: [0.9, 1.18, 0.9] }}
        transition={{ duration: 0.54, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />

      {/* Glowing Silver Orb Chandeliers */}
      {[274, 486].map((lx, idx) => (
        <g key={idx}>
          <line x1={lx} y1="60" x2={lx} y2="142" stroke="#adc9ba" strokeWidth="2" />
          <circle cx={lx} cy="148" r="16" fill="#63f2a5" opacity="0.35" />
          <circle cx={lx} cy="148" r="6.5" fill="#ebfff4" />
        </g>
      ))}

      {/* Four-Poster Emerald Canopy Dormitory Bed (Left) + Leather Lounge (Right) */}
      <g>
        <rect x="86" y="242" width="122" height="106" fill="#0e261a" stroke="#5b9676" strokeWidth="2.5" />
        <rect x="84" y="236" width="8" height="114" fill="#3a634d" />
        <rect x="202" y="236" width="8" height="114" fill="#3a634d" />
        <path d="M88 244 H206 L194 294 H100 Z" fill="#165936" />
        <rect x="100" y="314" width="94" height="24" rx="3" fill="#257a4d" />
        <rect x="106" y="302" width="26" height="12" rx="4" fill="#d9e8df" />
      </g>

      <path d="M530 328 Q530 272 586 272 Q642 272 642 328 Z" fill="#163b27" stroke="#629e7e" strokeWidth="2.2" />
      <rect x="494" y="318" width="26" height="22" fill="#22362b" stroke="#629e7e" strokeWidth="1.5" />

      <polygon points="236,420 318,320 442,320 524,420" fill="#124229" />
      <polygon points="256,420 326,326 434,326 504,420" fill="none" stroke="#c0f5d7" strokeOpacity="0.62" strokeWidth="1.8" />
    </g>
  );
}

function GryffindorTowerInterior({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <g>
      <rect width="760" height="420" fill="#210d0c" />
      <radialGradient id="gryffindorFireGlowBright" cx="50%" cy="60%" r="62%">
        <stop offset="0%" stopColor="#ffa74d" stopOpacity="0.64" />
        <stop offset="55%" stopColor="#bf2d26" stopOpacity="0.36" />
        <stop offset="100%" stopColor="#160908" stopOpacity="0.96" />
      </radialGradient>
      <rect width="760" height="420" fill="url(#gryffindorFireGlowBright)" />

      {/* Curved Stone Tower + Scarlet Tapestries */}
      <path d="M86 420 V112 Q380 4 674 112 V420 Z" fill="#2e1311" stroke="#854434" strokeWidth="4.5" />
      <rect x="236" y="122" width="48" height="126" fill="#911e1e" stroke="#f5ce6e" strokeWidth="2" />
      <rect x="476" y="122" width="48" height="126" fill="#911e1e" stroke="#f5ce6e" strokeWidth="2" />
      {/* Gold Lion Shield above Fireplace */}
      <path d="M360 132 H400 V158 Q380 176 360 158 Z" fill="#8f1e1e" stroke="#f5ce6e" strokeWidth="2.2" />

      {/* Left Starlit Castle Window */}
      <path d="M120 246 V134 Q164 88 208 134 V246 Z" fill="#131c38" stroke="#996647" strokeWidth="3.5" />
      <circle cx="148" cy="142" r="2.4" fill="#fff7db" />
      <circle cx="182" cy="158" r="2" fill="#fff7db" />
      <circle cx="166" cy="122" r="1.6" fill="#fff7db" />

      {/* Spiral Stone Staircase Ascending to Visible Scarlet Dormitory Beds */}
      <g>
        <path d="M538 298 V126 Q584 84 630 126 V298 Z" fill="#1b0e0c" stroke="#996647" strokeWidth="3.5" />
        {[280, 258, 236, 214, 192].map((sy, i) => (
          <rect key={i} x={546 + i * 7} y={sy} width={72 - i * 8} height="9" fill="#7d523b" rx="1.5" />
        ))}
        {/* Upper Dorm Bed Preview in Archway */}
        <rect x="556" y="142" width="54" height="32" fill="#7d1919" stroke="#f5ce6e" strokeWidth="1.4" />
        <rect x="562" y="158" width="16" height="8" rx="3" fill="#fff2d6" />
      </g>

      {/* Roaring Lion Hearth + Floating Sparks */}
      <path d="M302 320 V200 Q380 174 458 200 V320 Z" fill="#42261c" stroke="#e0a95e" strokeWidth="3.5" />
      <path d="M326 320 V230 Q380 210 434 230 V320 Z" fill="#140907" />
      <motion.path
        d="M344 319 Q364 240 380 274 Q396 232 416 319 Z"
        fill="#ff8730"
        animate={reducedMotion ? undefined : { scaleY: [0.92, 1.16, 0.95] }}
        transition={{ duration: 0.58, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />
      <motion.path
        d="M360 319 Q380 258 400 319 Z"
        fill="#fff1b0"
        animate={reducedMotion ? undefined : { scaleY: [0.9, 1.18, 0.9] }}
        transition={{ duration: 0.44, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />
      {!reducedMotion &&
        [356, 378, 396].map((sx, idx) => (
          <motion.circle
            key={idx}
            cx={sx}
            cy={290}
            r="2.2"
            fill="#ffd86b"
            animate={{ y: [-4, -46], opacity: [1, 0] }}
            transition={{ duration: 1.1 + idx * 0.25, delay: idx * 0.3, repeat: Infinity }}
          />
        ))}

      {/* Scarlet Wingback Chairs & Curled Ginger Cat by the Hearth */}
      <path d="M126 336 Q126 270 178 270 Q230 270 230 336 Z" fill="#941f1f" stroke="#f5ce6e" strokeWidth="2" />
      <path d="M524 338 Q524 280 572 280 Q620 280 620 338 Z" fill="#941f1f" stroke="#f5ce6e" strokeWidth="2" />
      <polygon points="228,420 316,320 444,320 532,420" fill="#7a1818" />
      <polygon points="248,420 326,326 434,326 512,420" fill="none" stroke="#ffd875" strokeOpacity="0.72" strokeWidth="2" />
      {/* Sleeping Ginger Cat */}
      <ellipse cx="426" cy="348" rx="16" ry="9" fill="#d97b34" />
      <circle cx="414" cy="344" r="6" fill="#d97b34" />
    </g>
  );
}

function RavenclawTowerInterior({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <g>
      <rect width="760" height="420" fill="#0b152e" />
      <radialGradient id="ravenclawStarGlowBright" cx="50%" cy="35%" r="65%">
        <stop offset="0%" stopColor="#5e93ff" stopOpacity="0.56" />
        <stop offset="100%" stopColor="#081024" stopOpacity="0.96" />
      </radialGradient>
      <rect width="760" height="420" fill="url(#ravenclawStarGlowBright)" />

      {/* Midnight-Blue Domed Observatory & Twinkling Constellations */}
      <path d="M84 420 V124 Q380 -10 676 124 V420 Z" fill="#13234a" stroke="#688ed6" strokeWidth="4" />
      {[
        [258, 66], [318, 46], [380, 36], [442, 48], [502, 68], [346, 86], [414, 84],
      ].map(([cx, cy], idx) => (
        <motion.circle
          key={idx}
          cx={cx}
          cy={cy}
          r="2.6"
          fill="#f2f7ff"
          animate={reducedMotion ? undefined : { opacity: [0.45, 1, 0.45] }}
          transition={{ duration: 1.8 + idx * 0.25, repeat: Infinity }}
        />
      ))}
      <path d="M258 66 L318 46 L380 36 L442 48 L502 68 M318 46 L346 86 L414 84 L442 48" stroke="#b8d4ff" strokeOpacity="0.62" strokeWidth="1.4" fill="none" />

      {/* Floor-to-Ceiling Mahogany Library Shelves with Colored Tomes */}
      {[110, 570].map((bx, idx) => (
        <g key={idx}>
          <rect x={bx} y="142" width="80" height="184" fill="#2b1e16" stroke="#8f7256" strokeWidth="2.4" />
          {[172, 208, 244, 280].map((ry, ri) => (
            <g key={ry}>
              <line x1={bx + 4} y1={ry} x2={bx + 76} y2={ry} stroke="#785e46" strokeWidth="3" />
              <rect x={bx + 10} y={ry - 22} width="9" height="20" fill={ri % 2 === 0 ? '#36589e' : '#854632'} />
              <rect x={bx + 22} y={ry - 24} width="10" height="22" fill="#2e6b54" />
              <rect x={bx + 36} y={ry - 19} width="9" height="17" fill="#a88040" />
              <rect x={bx + 50} y={ry - 23} width="11" height="21" fill="#4f3b78" />
            </g>
          ))}
        </g>
      ))}

      {/* Moonlit Arched Tower Windows */}
      {[242, 518].map((wx, idx) => (
        <g key={idx}>
          <path d={`M${wx - 36} 252 V134 Q${wx} 90 ${wx + 36} 134 V252 Z`} fill="#142b61" stroke="#8fb1f2" strokeWidth="3.2" />
          <circle cx={wx} cy="150" r="13" fill="#ebf2ff" opacity="0.52" />
        </g>
      ))}

      {/* Rotating Bronze Armillary Sphere & Levitating Open Spellbook */}
      <motion.g
        animate={reducedMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
        style={{ transformOrigin: '380px 128px' }}
      >
        <circle cx="380" cy="128" r="27" fill="none" stroke="#e5be70" strokeWidth="2.2" />
        <ellipse cx="380" cy="128" rx="27" ry="10" fill="none" stroke="#a6c8ff" strokeWidth="1.5" />
      </motion.g>
      <motion.g
        animate={reducedMotion ? undefined : { y: [-5, 5, -5] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path d="M466 250 Q482 242 496 250 L496 268 Q482 260 466 268 Z" fill="#f5ecd6" stroke="#c9a86b" strokeWidth="1.2" />
        <path d="M496 250 Q510 242 526 250 L526 268 Q510 260 496 268 Z" fill="#ebe0c7" stroke="#c9a86b" strokeWidth="1.2" />
      </motion.g>

      {/* Rowena Ravenclaw Marble Statue Alcove & Blue Starflame Hearth */}
      <path d="M308 320 V204 Q380 182 452 204 V320 Z" fill="#2e3959" stroke="#bdd1f7" strokeWidth="3" />
      <path d="M330 320 V234 Q380 216 430 234 V320 Z" fill="#0b1124" />
      <motion.path
        d="M350 319 Q380 248 410 319 Z"
        fill="#82b5ff"
        animate={reducedMotion ? undefined : { scaleY: [0.9, 1.15, 0.92] }}
        transition={{ duration: 0.85, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />
      {/* White Marble Diadem Crest */}
      <path d="M366 196 L380 182 L394 196" stroke="#e6f0ff" strokeWidth="2.5" fill="none" />
      <circle cx="380" cy="182" r="4" fill="#6aa8ff" />

      <polygon points="236,420 318,320 442,320 524,420" fill="#183470" />
      <polygon points="256,420 326,326 434,326 504,420" fill="none" stroke="#d9e7ff" strokeOpacity="0.65" strokeWidth="1.8" />
    </g>
  );
}

function HufflepuffSanctuaryInterior({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <g>
      <rect width="760" height="420" fill="#211709" />
      <radialGradient id="hufflepuffSunGlowBright" cx="50%" cy="52%" r="65%">
        <stop offset="0%" stopColor="#ffd463" stopOpacity="0.6" />
        <stop offset="65%" stopColor="#9e7021" stopOpacity="0.32" />
        <stop offset="100%" stopColor="#171007" stopOpacity="0.96" />
      </radialGradient>
      <rect width="760" height="420" fill="url(#hufflepuffSunGlowBright)" />

      <path d="M80 420 V126 Q380 18 680 126 V420 Z" fill="#302210" stroke="#a67a3a" strokeWidth="5" />

      {/* Round Sunlit Garden Windows with Swaying Ferns */}
      {[190, 570].map((wx, idx) => (
        <g key={idx}>
          <circle cx={wx} cy="176" r="46" fill="#6b501a" stroke="#c4974b" strokeWidth="5" />
          <circle cx={wx} cy="176" r="37" fill="#ffd666" opacity="0.54" />
          <motion.path
            d={`M${wx - 34} 152 Q${wx} 176 ${wx + 34} 152`}
            stroke="#6ebf5c"
            strokeWidth="6"
            fill="none"
            animate={reducedMotion ? undefined : { y: [-2, 3, -2] }}
            transition={{ duration: 2.8 + idx * 0.4, repeat: Infinity }}
          />
          <path d={`M${wx - 22} 198 Q${wx} 180 ${wx + 22} 198`} stroke="#559e45" strokeWidth="5" fill="none" />
        </g>
      ))}

      {/* Swaying Copper Lanterns */}
      {[292, 468].map((lx, idx) => (
        <motion.g
          key={idx}
          animate={reducedMotion ? undefined : { rotate: [-2.5, 2.5, -2.5] }}
          transition={{ duration: 3.2 + idx * 0.4, repeat: Infinity }}
          style={{ transformOrigin: `${lx}px 62px` }}
        >
          <line x1={lx} y1="62" x2={lx} y2="128" stroke="#c29752" strokeWidth="2" />
          <rect x={lx - 10} y="128" width="20" height="25" rx="3" fill="#573817" stroke="#e6b25a" strokeWidth="2" />
          <circle cx={lx} cy="140" r="7.5" fill="#ffe68f" />
          <circle cx={lx} cy="140" r="20" fill="#ffd978" opacity="0.32" />
        </motion.g>
      ))}

      {/* Cozy Brick Hearth & Steaming Copper Kettle */}
      <path d="M306 320 V202 Q380 180 454 202 V320 Z" fill="#4f341c" stroke="#cc9a54" strokeWidth="3.5" />
      <path d="M328 320 V232 Q380 214 432 232 V320 Z" fill="#170e07" />
      <motion.path
        d="M346 319 Q364 252 380 280 Q396 246 414 319 Z"
        fill="#ffb545"
        animate={reducedMotion ? undefined : { scaleY: [0.92, 1.15, 0.94] }}
        transition={{ duration: 0.7, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />
      <motion.path
        d="M362 319 Q380 266 398 319 Z"
        fill="#fff6c7"
        animate={reducedMotion ? undefined : { scaleY: [0.9, 1.17, 0.9] }}
        transition={{ duration: 0.52, repeat: Infinity }}
        style={{ transformOrigin: '380px 319px' }}
      />
      {/* Hanging Copper Kettle */}
      <line x1="380" y1="224" x2="380" y2="250" stroke="#998570" strokeWidth="2" />
      <circle cx="380" cy="257" r="9" fill="#c77d42" stroke="#f0b673" strokeWidth="1.2" />

      {/* Cozy Round Dormitory Alcove & Patchwork Sofas */}
      <g>
        <path d="M92 336 V264 Q146 232 200 264 V336 Z" fill="#3a2912" stroke="#ba8e45" strokeWidth="2.5" />
        <rect x="106" y="302" width="80" height="24" rx="4" fill="#a87d28" />
        <rect x="112" y="290" width="24" height="12" rx="4" fill="#fff0c4" />
      </g>
      <path d="M532 336 Q532 276 590 276 Q648 276 648 336 Z" fill="#75551c" stroke="#f0c563" strokeWidth="2" />

      <polygon points="236,420 318,320 442,320 524,420" fill="#664919" />
      <polygon points="256,420 326,326 434,326 504,420" fill="none" stroke="#fff2bd" strokeOpacity="0.68" strokeWidth="1.8" />
    </g>
  );
}

function HousePortalDoors({ house, reducedMotion }: { house: SortedHouse; reducedMotion: boolean }) {
  const openDelay = reducedMotion ? 0.15 : 0.85;
  const openDur = reducedMotion ? 0.55 : 2.1;

  if (house === 'Slytherin') {
    return (
      <>
        {/* Left & Right Carved Serpentine Stone Slabs */}
        <motion.g
          initial={reducedMotion ? { x: -330, opacity: 0.1 } : { x: 0, opacity: 1 }}
          animate={{ x: -340, opacity: 0.08 }}
          transition={{ duration: openDur, delay: openDelay, ease: [0.16, 1, 0.3, 1] }}
        >
          <rect x="0" y="0" width="380" height="420" fill="#101f17" stroke="#457d5e" strokeWidth="3.5" />
          <rect x="24" y="28" width="332" height="364" fill="none" stroke="#2c523d" strokeWidth="2" />
          <path d="M352 136 C322 160 338 196 364 212 C336 238 346 270 366 286" stroke="#5cf09f" strokeWidth="4.5" fill="none" />
        </motion.g>
        <motion.g
          initial={reducedMotion ? { x: 330, opacity: 0.1 } : { x: 0, opacity: 1 }}
          animate={{ x: 340, opacity: 0.08 }}
          transition={{ duration: openDur, delay: openDelay, ease: [0.16, 1, 0.3, 1] }}
        >
          <rect x="380" y="0" width="380" height="420" fill="#101f17" stroke="#457d5e" strokeWidth="3.5" />
          <rect x="404" y="28" width="332" height="364" fill="none" stroke="#2c523d" strokeWidth="2" />
          <path d="M408 136 C438 160 422 196 396 212 C424 238 414 270 394 286" stroke="#5cf09f" strokeWidth="4.5" fill="none" />
        </motion.g>
      </>
    );
  }

  if (house === 'Gryffindor') {
    return (
      <motion.g
        initial={reducedMotion ? { scaleX: 0.08, opacity: 0.06 } : { scaleX: 1, opacity: 1 }}
        animate={{ scaleX: 0.05, opacity: 0.04 }}
        transition={{ duration: openDur, delay: openDelay, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformOrigin: '108px 210px' }}
      >
        {/* Ornate Gilded Frame & The Fat Lady Portrait */}
        <rect x="108" y="34" width="544" height="352" fill="#3a1414" stroke="#f0be5b" strokeWidth="10" />
        <rect x="126" y="52" width="508" height="316" fill="#4f1818" stroke="#c9953b" strokeWidth="3" />
        <ellipse cx="380" cy="210" rx="158" ry="136" fill="#631f1f" stroke="#f0be5b" strokeWidth="4.5" />
        {/* Fat Lady Portrait Figure */}
        <circle cx="380" cy="166" r="28" fill="#f2cda8" />
        <path d="M352 160 Q380 128 408 160" fill="#704028" />
        <path d="M322 316 Q380 198 438 316 Z" fill="#e08c9d" stroke="#f7ced6" strokeWidth="2" />
      </motion.g>
    );
  }

  if (house === 'Ravenclaw') {
    return (
      <>
        <motion.g
          initial={reducedMotion ? { x: -330, opacity: 0.1 } : { x: 0, opacity: 1 }}
          animate={{ x: -340, opacity: 0.08 }}
          transition={{ duration: openDur, delay: openDelay, ease: [0.16, 1, 0.3, 1] }}
        >
          <rect x="0" y="0" width="380" height="420" fill="#112047" stroke="#e0b865" strokeWidth="3.5" />
          <rect x="28" y="32" width="322" height="356" fill="none" stroke="#36559c" strokeWidth="2" />
          {/* Left Eagle Wing Knocker */}
          <path d="M308 192 Q344 176 372 204 L344 226 Z" fill="#e0b865" />
        </motion.g>
        <motion.g
          initial={reducedMotion ? { x: 330, opacity: 0.1 } : { x: 0, opacity: 1 }}
          animate={{ x: 340, opacity: 0.08 }}
          transition={{ duration: openDur, delay: openDelay, ease: [0.16, 1, 0.3, 1] }}
        >
          <rect x="380" y="0" width="380" height="420" fill="#112047" stroke="#e0b865" strokeWidth="3.5" />
          <rect x="410" y="32" width="322" height="356" fill="none" stroke="#36559c" strokeWidth="2" />
          {/* Right Eagle Wing Knocker */}
          <path d="M452 192 Q416 176 388 204 L416 226 Z" fill="#e0b865" />
        </motion.g>
      </>
    );
  }

  // Hufflepuff: Stacked Cider Barrels flanking the Round Oak Cellar Door
  return (
    <motion.g
      initial={reducedMotion ? { scaleX: 0.08, opacity: 0.06 } : { scaleX: 1, opacity: 1 }}
      animate={{ scaleX: 0.05, opacity: 0.04 }}
      transition={{ duration: openDur, delay: openDelay, ease: [0.16, 1, 0.3, 1] }}
      style={{ transformOrigin: '140px 210px' }}
    >
      <rect x="0" y="0" width="760" height="420" fill="#261b0d" />
      {/* Flanking Cider Barrels */}
      {[108, 652].map((bx, i) => (
        <g key={i}>
          <ellipse cx={bx} cy="296" rx="54" ry="72" fill="#4f3416" stroke="#2b1b0a" strokeWidth="4" />
          <line x1={bx - 52} y1="268" x2={bx + 52} y2="268" stroke="#8c7a5b" strokeWidth="4" />
          <line x1={bx - 52} y1="324" x2={bx + 52} y2="324" stroke="#8c7a5b" strokeWidth="4" />
        </g>
      ))}
      <circle cx="380" cy="210" r="168" fill="#704c21" stroke="#e3b256" strokeWidth="8" />
      <line x1="246" y1="158" x2="514" y2="158" stroke="#422a0f" strokeWidth="5" />
      <line x1="228" y1="262" x2="532" y2="262" stroke="#422a0f" strokeWidth="5" />
      <circle cx="508" cy="210" r="13" fill="#ebC16d" />
    </motion.g>
  );
}

export function DormEntranceScene({
  house,
  reducedMotion,
  onSkipToNext,
}: {
  house: SortedHouse;
  reducedMotion: boolean;
  onSkipToNext: () => void;
}) {
  const pal = SCENE_PALETTES[house];

  return (
    <motion.div
      key={`dorm-${house}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.45 }}
      className="relative overflow-hidden border-2 bg-[#0b0908] shadow-2xl"
      style={{ borderColor: pal.primary }}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden">
        <svg
          viewBox="0 0 760 420"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          aria-label={`Entering the ${house} Common Room and Dormitory`}
        >
          {/* Interior Walk-In Layer with Gentle Walking Stride Motion */}
          <motion.g
            initial={reducedMotion ? false : { scale: 0.86, opacity: 0.5, y: 0 }}
            animate={
              reducedMotion
                ? { scale: 1, opacity: 1 }
                : { scale: 1.12, opacity: 1, y: [0, -4, 0, -3, 0] }
            }
            transition={{
              scale: { duration: 4.8, delay: 0.65, ease: [0.16, 1, 0.3, 1] },
              opacity: { duration: 1.8, delay: 0.5 },
              y: { duration: 1.35, repeat: 3, ease: 'easeInOut' },
            }}
            style={{ transformOrigin: '380px 230px' }}
          >
            {house === 'Slytherin' && <SlytherinDungeonInterior reducedMotion={reducedMotion} />}
            {house === 'Gryffindor' && <GryffindorTowerInterior reducedMotion={reducedMotion} />}
            {house === 'Ravenclaw' && <RavenclawTowerInterior reducedMotion={reducedMotion} />}
            {house === 'Hufflepuff' && <HufflepuffSanctuaryInterior reducedMotion={reducedMotion} />}
          </motion.g>

          {/* Closed House Doorway -> Opening Portal */}
          <HousePortalDoors house={house} reducedMotion={reducedMotion} />

          {/* Foreground Castle Stone Corridor Archway zooming past as you step inside */}
          {!reducedMotion && (
            <motion.g
              initial={{ scale: 1, opacity: 1 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 2.3, delay: 0.9, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: '380px 220px' }}
              className="pointer-events-none"
            >
              <path
                d="M0 0 H760 V420 H660 V135 Q380 28 100 135 V420 H0 Z"
                fill="#0b0908"
                stroke="#3d3226"
                strokeWidth="5"
              />
              {/* Corridor Wall Torch Sconces */}
              {[52, 708].map((tx, idx) => (
                <g key={idx}>
                  <rect x={tx - 4} y="195" width="8" height="28" fill="#5e4934" />
                  <circle cx={tx} cy="186" r="14" fill="#ffae42" opacity="0.35" />
                  <ellipse cx={tx} cy="186" rx="5" ry="9" fill="#ffd269" />
                </g>
              ))}
            </motion.g>
          )}
        </svg>

        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-4">
          <div
            className="flex items-center gap-2 border bg-[#0e0b09]/90 px-3.5 py-1.5 text-xs font-medium text-[#f8ecd2] backdrop-blur-sm"
            style={{ borderColor: pal.primary }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: pal.secondary }} />
            <span>Act II · {pal.dormTitle}</span>
          </div>
          <button
            type="button"
            onClick={onSkipToNext}
            className="pointer-events-auto flex items-center gap-1 border border-[#c4a872]/55 bg-[#1a140e]/92 px-3 py-1.5 text-[11px] font-medium text-[#f5ebd6] backdrop-blur-sm transition-colors hover:bg-[#2a2015]"
          >
            <span>Reveal Wand &amp; Perk</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/80 to-transparent px-6 pt-12 pb-5 text-center">
          <p className="font-serif text-base italic text-[#fff4dc] md:text-lg">
            {pal.dormLine}
          </p>
        </div>
      </div>
    </motion.div>
  );
}
