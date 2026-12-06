import { useEffect, useRef, useState } from 'react';
import { Award, Check, ChevronLeft, RefreshCw, Sparkles, Wand2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundEngine } from '../audio/soundEngine';
import { HOGWARTS_HOUSES } from '../constants/presets';
import { useDiary } from '../contexts/DiaryContext';
import { HogwartsHouse, WandCore, WandLength, WandWood } from '../types/diary';
import { BanquetApplauseScene, DormEntranceScene } from './CeremonyCinematic';

interface GeneratedWand {
  wood: WandWood;
  core: WandCore;
  length: WandLength;
  perk: string;
}

const HOUSE_AMBIENCE: Record<
  Exclude<HogwartsHouse, 'Unsorted'>,
  {
    primary: string;
    secondary: string;
    glow: string;
    border: string;
    surface: string;
    whisper: string;
    hallTitle: string;
  }
> = {
  Slytherin: {
    primary: '#34a86e',
    secondary: '#a8d5ba',
    glow: 'rgba(26, 118, 72, 0.42)',
    border: 'rgba(84, 192, 134, 0.55)',
    surface: 'rgba(12, 34, 24, 0.72)',
    whisper: 'Ambition, cunning, and a mind built to bend secrets to its will…',
    hallTitle: 'Chamber of the Serpent',
  },
  Gryffindor: {
    primary: '#d9534f',
    secondary: '#f2b866',
    glow: 'rgba(168, 34, 34, 0.42)',
    border: 'rgba(224, 128, 86, 0.58)',
    surface: 'rgba(46, 15, 15, 0.72)',
    whisper: 'Fierce nerve, daring heart, and a spirit unafraid of the dark…',
    hallTitle: 'Tower of the Lion',
  },
  Ravenclaw: {
    primary: '#5a8dee',
    secondary: '#b7cffc',
    glow: 'rgba(38, 78, 168, 0.42)',
    border: 'rgba(116, 164, 240, 0.55)',
    surface: 'rgba(14, 25, 52, 0.72)',
    whisper: 'Sharp wit, restless inquiry, and wisdom beyond the ordinary…',
    hallTitle: 'Spire of the Eagle',
  },
  Hufflepuff: {
    primary: '#e2b64b',
    secondary: '#f7df99',
    glow: 'rgba(196, 142, 32, 0.38)',
    border: 'rgba(232, 188, 78, 0.55)',
    surface: 'rgba(42, 32, 14, 0.72)',
    whisper: 'Steadfast loyalty, quiet patience, and endurance that outlasts all…',
    hallTitle: 'Hearth of the Badger',
  },
};

const WOOD_PALETTE: Record<WandWood, { shaft: string; grain: string; handle: string }> = {
  Ebony: { shaft: '#1f1e24', grain: '#3f3d4c', handle: '#121116' },
  Yew: { shaft: '#6e3b28', grain: '#9b5a40', handle: '#462317' },
  Vine: { shaft: '#52603d', grain: '#7a8f5e', handle: '#354026' },
  Mahogany: { shaft: '#6a2621', grain: '#9a4139', handle: '#421613' },
  Hawthorn: { shaft: '#7e6348', grain: '#ac8a68', handle: '#513f2d' },
  'English Oak': { shaft: '#8a5c32', grain: '#ba824e', handle: '#59391d' },
  'Black Walnut': { shaft: '#3d2c24', grain: '#664c40', handle: '#261a15' },
};

const CORE_AURA: Record<WandCore, { color: string; shimmer: string }> = {
  'Phoenix Feather': { color: '#f5b041', shimmer: 'rgba(245, 176, 65, 0.65)' },
  'Dragon Heartstring': { color: '#e74c3c', shimmer: 'rgba(231, 76, 60, 0.6)' },
  'Unicorn Hair': { color: '#d7e6f5', shimmer: 'rgba(215, 230, 245, 0.6)' },
  'Thestral Tail Hair': { color: '#9aa8c7', shimmer: 'rgba(154, 168, 199, 0.55)' },
  'Basilisk Horn': { color: '#3bc47d', shimmer: 'rgba(59, 196, 125, 0.62)' },
};

const CEREMONY_EMBERS = [
  { id: 1, left: '10%', top: '78%', delay: 0, dur: 5.2, size: 3 },
  { id: 2, left: '22%', top: '86%', delay: 1.1, dur: 6.1, size: 2 },
  { id: 3, left: '36%', top: '74%', delay: 0.4, dur: 4.8, size: 3 },
  { id: 4, left: '51%', top: '88%', delay: 1.7, dur: 5.6, size: 2 },
  { id: 5, left: '66%', top: '80%', delay: 0.8, dur: 5.0, size: 3 },
  { id: 6, left: '79%', top: '84%', delay: 2.0, dur: 6.4, size: 2 },
  { id: 7, left: '90%', top: '75%', delay: 0.3, dur: 5.4, size: 3 },
];

const WAND_TIP_SPARKS = Array.from({ length: 14 }, (_, idx) => {
  const angle = (idx / 14) * Math.PI * 2;
  const dist = idx % 2 === 0 ? 48 : 30;
  return {
    id: idx,
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist,
    size: idx % 3 === 0 ? 4 : 2.5,
    delay: 0.25 + (idx % 4) * 0.05,
  };
});

function HouseCrestEmblem({
  house,
  size = 48,
}: {
  house: Exclude<HogwartsHouse, 'Unsorted'>;
  size?: number;
}) {
  const accent = HOUSE_AMBIENCE[house].primary;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_0_10px_rgba(0,0,0,0.65)]"
    >
      <path
        d="M32 6L54 14V31C54 45.2 44.3 54.4 32 59C19.7 54.4 10 45.2 10 31V14L32 6Z"
        fill="rgba(16, 13, 11, 0.94)"
        stroke={accent}
        strokeWidth="2.3"
      />
      <path
        d="M32 10.5L49.5 17V30.8C49.5 42.3 41.8 49.8 32 53.8C22.2 49.8 14.5 42.3 14.5 30.8V17L32 10.5Z"
        stroke="rgba(216, 188, 132, 0.42)"
        strokeWidth="1.1"
      />
      {house === 'Slytherin' && (
        <path
          d="M37 21C32 18.5 25 20.5 25 25.5C25 30.5 39 29.5 39 35.5C39 40.5 32 43 26 40M38 22L42 20M25 40L22 43"
          stroke={accent}
          strokeWidth="2.7"
          strokeLinecap="round"
        />
      )}
      {house === 'Gryffindor' && (
        <path
          d="M32 18V44M25 27H39M28 44H36M29 19L32 15L35 19"
          stroke={accent}
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {house === 'Ravenclaw' && (
        <path
          d="M19 30C23 24 28 24 32 29C36 24 41 24 45 30M23 36C26 33 29 33 32 37C35 33 38 33 41 36M32 20L35 24L32 27L29 24L32 20Z"
          stroke={accent}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {house === 'Hufflepuff' && (
        <path
          d="M23 22H41L38 33C37.2 35.8 34.8 37.5 32 37.5C29.2 37.5 26.8 35.8 26 33L23 22ZM32 37.5V44M26 44H38"
          stroke={accent}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function WandArtwork({
  wood,
  core,
  animateReveal,
  reducedMotion,
}: {
  wood: WandWood;
  core: WandCore;
  animateReveal: boolean;
  reducedMotion: boolean;
}) {
  const palette = WOOD_PALETTE[wood];
  const aura = CORE_AURA[core];
  const shouldAnimate = animateReveal && !reducedMotion;

  return (
    <div className="relative flex h-32 w-full items-center justify-center overflow-hidden border border-[#c4a872]/35 bg-[#0b0908]">
      {/* Velvet Box Lining Gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(44, 34, 24, 0.45) 0%, rgba(10, 8, 7, 0.96) 78%)',
        }}
      />

      {/* Core Radial Glow behind tip */}
      <motion.div
        key={`${wood}-${core}-glow-${animateReveal}`}
        initial={shouldAnimate ? { opacity: 0, scale: 0.3 } : { opacity: 0.8, scale: 1 }}
        animate={{ opacity: [0.6, 1, 0.82], scale: [0.92, 1.12, 1] }}
        transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute right-8 h-36 w-36 rounded-full blur-2xl"
        style={{ background: aura.shimmer }}
      />

      {/* Sweeping Light Beam along the wand shaft */}
      {shouldAnimate && (
        <motion.div
          key={`${wood}-${core}-sweep`}
          initial={{ x: '-80%', opacity: 0 }}
          animate={{ x: '160%', opacity: [0, 1, 0] }}
          transition={{ duration: 1.15, delay: 0.12, ease: 'easeInOut' }}
          className="pointer-events-none absolute inset-y-0 w-28"
          style={{
            background: `linear-gradient(90deg, transparent, ${aura.shimmer}, #fff6d966, transparent)`,
          }}
        />
      )}

      {/* Tip Spark Burst on Awakening */}
      {shouldAnimate && (
        <div className="pointer-events-none absolute right-[13%] top-1/2 -translate-y-1/2">
          {WAND_TIP_SPARKS.map((sp) => (
            <motion.span
              key={`${wood}-${core}-spark-${sp.id}`}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
              animate={{
                x: [0, sp.dx],
                y: [0, sp.dy],
                opacity: [0, 1, 0],
                scale: [0.5, 1.35, 0],
              }}
              transition={{ duration: 1.1, delay: sp.delay, ease: 'easeOut' }}
              className="absolute rounded-full"
              style={{
                width: sp.size,
                height: sp.size,
                backgroundColor: aura.color,
                boxShadow: `0 0 8px ${aura.color}`,
              }}
            />
          ))}
        </div>
      )}

      <motion.svg
        key={`${wood}-${core}-svg-${animateReveal}`}
        viewBox="0 0 480 84"
        className="relative z-10 h-20 w-[92%] max-w-lg"
        fill="none"
        initial={shouldAnimate ? { opacity: 0, scale: 0.86, y: 10 } : false}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Carved Handle */}
        <path
          d="M28 42C28 36 35 33.5 46 33.5L128 36C133 36 136 38.5 136 42C136 45.5 133 48 128 48L46 50.5C35 50.5 28 48 28 42Z"
          fill={palette.handle}
          stroke="#c4a872"
          strokeOpacity="0.55"
          strokeWidth="1.3"
        />
        {/* Decorative Collar Rings */}
        <rect x="64" y="34" width="4.5" height="16" rx="1.5" fill="#d7be89" fillOpacity="0.78" />
        <rect x="94" y="35" width="4.5" height="14" rx="1.5" fill="#d7be89" fillOpacity="0.6" />
        <rect x="128" y="35.5" width="5.5" height="13" rx="1.5" fill="#d7be89" fillOpacity="0.88" />

        {/* Tapered Shaft */}
        <path
          d="M134 38L418 40.8C421.5 40.8 423 42 423 42C423 42 421.5 43.2 418 43.2L134 46V38Z"
          fill={palette.shaft}
        />
        <path
          d="M142 40.2L404 41.7"
          stroke={palette.grain}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />

        {/* Core Spark at Tip */}
        <motion.circle
          cx="426"
          cy="42"
          r="6"
          fill={aura.color}
          initial={shouldAnimate ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 0.95 }}
          animate={{ scale: [0.9, 1.35, 1], opacity: [0.85, 1, 0.9] }}
          transition={{ duration: 1.5, repeat: shouldAnimate ? Infinity : 0, repeatType: 'mirror' }}
        />
        <circle cx="426" cy="42" r="2.6" fill="#ffffff" />
        <path
          d="M426 25V33M426 51V59M409 42H417M435 42H443"
          stroke={aura.color}
          strokeOpacity="0.85"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </motion.svg>
    </div>
  );
}

const RANDOM_WANDS: GeneratedWand[] = [
  {
    wood: 'Yew',
    core: 'Phoenix Feather',
    length: '12½ inches',
    perk: 'Resilient Flame: Tom Riddle tests your resolve with deeper philosophical riddles and sharper psychological insight.',
  },
  {
    wood: 'Ebony',
    core: 'Dragon Heartstring',
    length: '13 inches',
    perk: 'Fiery Determination: Tom Riddle responds with heightened intensity and acknowledges your unyielding ambition.',
  },
  {
    wood: 'Vine',
    core: 'Unicorn Hair',
    length: '11½ inches',
    perk: 'Subtle Fidelity: Tom Riddle is unusually gentle, trusting, and conversational in tone.',
  },
  {
    wood: 'Mahogany',
    core: 'Thestral Tail Hair',
    length: '13½ inches',
    perk: 'Shadow Sight: Tom Riddle reveals hidden historical echoes and obscure memories more readily.',
  },
  {
    wood: 'Hawthorn',
    core: 'Basilisk Horn',
    length: '12 inches',
    perk: 'Serpentine Resonance: Tom Riddle regards you with rare kinship and shares guarded secrets of Hogwarts.',
  },
  {
    wood: 'Black Walnut',
    core: 'Phoenix Feather',
    length: '12¾ inches',
    perk: 'Sharp Intuition: Tom Riddle answers with precise intellectual sharpness, challenging your assumptions.',
  },
  {
    wood: 'English Oak',
    core: 'Dragon Heartstring',
    length: '13¼ inches',
    perk: 'Steadfast Loyalty: Tom Riddle tests the depth of your allegiance with measured, cautious trust.',
  },
  {
    wood: 'Yew',
    core: 'Thestral Tail Hair',
    length: '13½ inches',
    perk: 'Mortal Echo: Tom Riddle speaks openly of legacy, destiny, and fears lingering beneath Hogwarts.',
  },
  {
    wood: 'Ebony',
    core: 'Basilisk Horn',
    length: '12¾ inches',
    perk: 'Chamber Whisper: Tom Riddle grows conspiratorial and hints at ancient secrets hidden below the castle.',
  },
  {
    wood: 'Vine',
    core: 'Phoenix Feather',
    length: '11 inches',
    perk: 'Kindred Spark: Tom Riddle mirrors your curiosity and treats you as an equal confidant.',
  },
  {
    wood: 'Hawthorn',
    core: 'Unicorn Hair',
    length: '11½ inches',
    perk: 'Contradictory Grace: Tom Riddle fluctuates between disarming warmth and guarded mystery.',
  },
  {
    wood: 'Black Walnut',
    core: 'Thestral Tail Hair',
    length: '12½ inches',
    perk: 'Truth Seeker: Tom Riddle sees through half-truths instantly and presses for candid confessions.',
  },
  {
    wood: 'Mahogany',
    core: 'Dragon Heartstring',
    length: '13 inches',
    perk: 'Commanding Presence: Tom Riddle respects bold declarations and responds with sharper wit.',
  },
  {
    wood: 'English Oak',
    core: 'Unicorn Hair',
    length: '12 inches',
    perk: 'Shielded Mind: Tom Riddle struggles to unsettle you and responds with respectful intrigue.',
  },
];

function pickRandomWand(exclude?: GeneratedWand): GeneratedWand {
  const pool = exclude
    ? RANDOM_WANDS.filter(
        (w) => !(w.wood === exclude.wood && w.core === exclude.core && w.length === exclude.length),
      )
    : RANDOM_WANDS;
  const candidates = pool.length > 0 ? pool : RANDOM_WANDS;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

interface SortingQuestion {
  id: number;
  prompt: string;
  options: Array<{ text: string; house: HogwartsHouse }>;
}

const SORTING_QUESTION_BANK: SortingQuestion[] = [
  {
    id: 1,
    prompt: 'When faced with an ancient, locked door in a forgotten corridor, what is your first instinct?',
    options: [
      { text: 'Seek the quickest leverage or clever bypass to bend the lock to your will.', house: 'Slytherin' },
      { text: 'Test the latch boldly and brace yourself for whatever waits behind it.', house: 'Gryffindor' },
      { text: 'Study the runic carvings and mechanisms until the riddle reveals itself.', house: 'Ravenclaw' },
      { text: 'Check whether anyone else in the corridor needs help before proceeding.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 2,
    prompt: 'Which legacy do you hope Hogwarts remembers long after your final term?',
    options: [
      { text: 'A name of unmistakable influence and historic mastery.', house: 'Slytherin' },
      { text: 'Deeds of courage spoken of beside the hearth.', house: 'Gryffindor' },
      { text: 'A discovery or treatise that reshaped magical understanding.', house: 'Ravenclaw' },
      { text: 'An unbreakable bond of kindness and fair stewardship.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 3,
    prompt: 'In the dead of night, what thoughts keep you watchful?',
    options: [
      { text: 'How to turn tomorrow’s uncertainties to your advantage.', house: 'Slytherin' },
      { text: 'The call to prove yourself against a worthy challenge.', house: 'Gryffindor' },
      { text: 'An unanswered question lingering in the margins of a tome.', house: 'Ravenclaw' },
      { text: 'Whether those closest to you are safe and at ease.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 4,
    prompt: 'You discover an unmarked black leather diary lying alone in an empty classroom. What do you do?',
    options: [
      { text: 'Pocket it quietly; an unguarded secret is an opportunity.', house: 'Slytherin' },
      { text: 'Open it straight away and write a challenge across the page.', house: 'Gryffindor' },
      { text: 'Cast revealing charms first to inspect its ink, binding, and age.', house: 'Ravenclaw' },
      { text: 'Ask around the common rooms in case another student lost it.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 5,
    prompt: 'A classmate takes the blame for a mishap you witnessed. How do you respond?',
    options: [
      { text: 'Observe how the situation unfolds before deciding where your interest lies.', house: 'Slytherin' },
      { text: 'Step forward immediately and speak the truth in front of everyone.', house: 'Gryffindor' },
      { text: 'Reconstruct the exact facts so no false conclusion stands.', house: 'Ravenclaw' },
      { text: 'Stand beside them so they do not face the consequence alone.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 6,
    prompt: 'If you could brew a single vial in Slughorn’s dungeon without supervision, which would you choose?',
    options: [
      { text: 'Felix Felicis — fortune shaped smoothly to your aims.', house: 'Slytherin' },
      { text: 'A draught of fearless nerve to conquer impossible odds.', house: 'Gryffindor' },
      { text: 'Wit-Sharpening Potion to unlock clarity of thought.', house: 'Ravenclaw' },
      { text: 'A restorative elixir to mend weary companions.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 7,
    prompt: 'Four goblets stand upon a stone plinth in the Forbidden Forest. Which draws your hand?',
    options: [
      { text: 'The silver chalice shimmering like moonlight over dark water.', house: 'Slytherin' },
      { text: 'The scarlet cup burning warm with sparks at its rim.', house: 'Gryffindor' },
      { text: 'The sapphire vessel humming with faint starlight and logic.', house: 'Ravenclaw' },
      { text: 'The earthen pewter mug smelling of warm honey and rain.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 8,
    prompt: 'Which whisper from the shadows would tempt you most?',
    options: [
      { text: '“I can teach you power no ordinary wizard dares claim.”', house: 'Slytherin' },
      { text: '“Beyond this threshold waits a trial only the bold survive.”', house: 'Gryffindor' },
      { text: '“Here lies the forgotten truth the Founders sealed away.”', house: 'Ravenclaw' },
      { text: '“Someone lost is calling out and needs a steady hand.”', house: 'Hufflepuff' },
    ],
  },
  {
    id: 9,
    prompt: 'How do you prefer to settle a bitter rivalry?',
    options: [
      { text: 'Outmanoeuvre your rival until they defeat themselves.', house: 'Slytherin' },
      { text: 'Meet face-to-face in an open, unmistakable duel.', house: 'Gryffindor' },
      { text: 'Outthink them with preparation they never anticipated.', house: 'Ravenclaw' },
      { text: 'Refuse petty cruelty and win through steady perseverance.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 10,
    prompt: 'Which chamber in Hogwarts feels most like home at dusk?',
    options: [
      { text: 'A quiet, lamp-lit alcove beneath the lake where shadows drift.', house: 'Slytherin' },
      { text: 'A high tower crackling with firelight and wind against the panes.', house: 'Gryffindor' },
      { text: 'The Restricted Section surrounded by leather spines and star charts.', house: 'Ravenclaw' },
      { text: 'A warm subterranean room scented with cedarwood and herbs.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 11,
    prompt: 'What kind of magic fascinates you most deeply?',
    options: [
      { text: 'Enchantments of persuasion, subtlety, and hidden intent.', house: 'Slytherin' },
      { text: 'Daring defensive charms and fierce wandwork.', house: 'Gryffindor' },
      { text: 'Ancient arithmancy, wandlore, and lost languages.', house: 'Ravenclaw' },
      { text: 'Herbology, healing spells, and protective wards.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 12,
    prompt: 'When Tom Riddle asks why you came to his diary, which answer feels truest?',
    options: [
      { text: '“Because I recognised something rare and wanted to master it.”', house: 'Slytherin' },
      { text: '“Because a mystery dared me to see what lay inside.”', house: 'Gryffindor' },
      { text: '“Because I wished to understand how such magic works.”', house: 'Ravenclaw' },
      { text: '“Because even an echo in ink deserves someone who listens.”', house: 'Hufflepuff' },
    ],
  },
  {
    id: 13,
    prompt: 'You hear footsteps approaching after curfew while holding a forbidden scroll. What is your move?',
    options: [
      { text: 'Slip behind a tapestry and craft a seamless alibi if spotted.', house: 'Slytherin' },
      { text: 'Stand your ground or sprint straight past the corner.', house: 'Gryffindor' },
      { text: 'Disguise the parchment beneath an ordinary textbook cover.', house: 'Ravenclaw' },
      { text: 'Ensure your companion gets away safely before worrying about yourself.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 14,
    prompt: 'Which flaw in others tries your patience most quickly?',
    options: [
      { text: 'Clumsy short-sightedness and wasted potential.', house: 'Slytherin' },
      { text: 'Cowardice when loyalty demands action.', house: 'Gryffindor' },
      { text: 'Refusing to question or think beyond habit.', house: 'Ravenclaw' },
      { text: 'Cruelty toward those who cannot defend themselves.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 15,
    prompt: 'You are handed a blank map of Hogwarts with a single unlabelled door. What does it mean to you?',
    options: [
      { text: 'An unclaimed advantage waiting for the first finder.', house: 'Slytherin' },
      { text: 'An invitation to step through tonight.', house: 'Gryffindor' },
      { text: 'A puzzle in architecture waiting to be solved.', house: 'Ravenclaw' },
      { text: 'A quiet refuge where friends might gather in peace.', house: 'Hufflepuff' },
    ],
  },
  {
    id: 16,
    prompt: 'Before your first wand chooses you, what quality do you silently hope it senses in your hand?',
    options: [
      { text: 'Sharp ambition that refuses second place.', house: 'Slytherin' },
      { text: 'An unbending heart ready for the unknown.', house: 'Gryffindor' },
      { text: 'A restless mind hungry for mastery.', house: 'Ravenclaw' },
      { text: 'Quiet, enduring faithfulness that never wavers.', house: 'Hufflepuff' },
    ],
  },
];

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function drawCeremonyQuestions(seenIds: Set<number>, count = 4): SortingQuestion[] {
  let unseen = SORTING_QUESTION_BANK.filter((q) => !seenIds.has(q.id));
  if (unseen.length < count) {
    seenIds.clear();
    unseen = [...SORTING_QUESTION_BANK];
  }
  const picked = shuffleArray(unseen).slice(0, count).map((q) => ({
    ...q,
    options: shuffleArray(q.options),
  }));
  picked.forEach((q) => seenIds.add(q.id));
  return picked;
}

export function HouseSortingModal() {
  const { activeDrawer, setActiveDrawer, settings, updateSettings } = useDiary();
  const reducedMotion = settings.environment.reducedMotion;
  const isMandatory = settings.hogwartsHouse === 'Unsorted';

  const [selectedHouse, setSelectedHouse] = useState<HogwartsHouse>(
    settings.hogwartsHouse === 'Unsorted' ? 'Slytherin' : settings.hogwartsHouse,
  );
  const [bondedWand, setBondedWand] = useState<GeneratedWand>(() =>
    settings.hogwartsHouse === 'Unsorted'
      ? pickRandomWand()
      : {
          wood: settings.wandWood,
          core: settings.wandCore,
          length: settings.wandLength,
          perk: settings.wandPerk,
        },
  );

  const [sortingMode, setSortingMode] = useState<'choose' | 'ceremony'>('choose');
  const [ceremonyStage, setCeremonyStage] = useState<'select' | 'banquet' | 'dorm' | 'reveal'>(
    'select',
  );
  const [hasNewWand, setHasNewWand] = useState(false);
  const [revealKey, setRevealKey] = useState(0);
  const [seenQuestionIds] = useState<Set<number>>(() => new Set());
  const [ceremonyQuestions, setCeremonyQuestions] = useState<SortingQuestion[]>(() =>
    drawCeremonyQuestions(seenQuestionIds, 4),
  );
  const [currentQIdx, setCurrentQIdx] = useState(0);
  const [tally, setTally] = useState<Record<HogwartsHouse, number>>({
    Slytherin: 0,
    Gryffindor: 0,
    Ravenclaw: 0,
    Hufflepuff: 0,
    Unsorted: 0,
  });
  const [sortingResult, setSortingResult] = useState<HogwartsHouse | null>(null);
  const deliberationTimerRef = useRef<number | null>(null);

  const clearDeliberationTimer = () => {
    if (deliberationTimerRef.current !== null) {
      window.clearTimeout(deliberationTimerRef.current);
      deliberationTimerRef.current = null;
    }
  };

  const startFreshCeremony = () => {
    clearDeliberationTimer();
    setCeremonyQuestions(drawCeremonyQuestions(seenQuestionIds, 4));
    setCurrentQIdx(0);
    setTally({ Slytherin: 0, Gryffindor: 0, Ravenclaw: 0, Hufflepuff: 0, Unsorted: 0 });
    setSortingResult(null);
    setCeremonyStage('select');
  };

  useEffect(() => {
    return () => clearDeliberationTimer();
  }, []);

  useEffect(() => {
    if (activeDrawer !== 'house') {
      clearDeliberationTimer();
      return;
    }
    startFreshCeremony();
    setHasNewWand(false);
    setCeremonyStage('select');
    if (settings.hogwartsHouse === 'Unsorted') {
      setSelectedHouse('Slytherin');
      setBondedWand(pickRandomWand());
    } else {
      setSelectedHouse(settings.hogwartsHouse);
      setBondedWand({
        wood: settings.wandWood,
        core: settings.wandCore,
        length: settings.wandLength,
        perk: settings.wandPerk,
      });
    }
  }, [
    activeDrawer,
    settings.hogwartsHouse,
    settings.wandWood,
    settings.wandCore,
    settings.wandLength,
    settings.wandPerk,
  ]);

  if (activeDrawer !== 'house') return null;

  const activeHouseKey = (
    sortingResult ?? (selectedHouse === 'Unsorted' ? 'Slytherin' : selectedHouse)
  ) as Exclude<HogwartsHouse, 'Unsorted'>;
  const activeAmbience = HOUSE_AMBIENCE[activeHouseKey];

  const jumpToReveal = () => {
    clearDeliberationTimer();
    setRevealKey((k) => k + 1);
    setCeremonyStage('reveal');
    soundEngine.playCeremonyChime();
  };

  const enterDormAct = () => {
    clearDeliberationTimer();
    setCeremonyStage('dorm');
    soundEngine.playDormEntrance();
    const dormMs = reducedMotion ? 3200 : 5800;
    deliberationTimerRef.current = window.setTimeout(() => {
      jumpToReveal();
    }, dormMs);
  };

  const triggerGrandReveal = (
    house: Exclude<HogwartsHouse, 'Unsorted'>,
    rollFreshWand: boolean,
    sequence: 'full' | 'wand-only' = 'full',
  ) => {
    clearDeliberationTimer();
    setSelectedHouse(house);
    if (rollFreshWand) {
      setBondedWand((prev) => pickRandomWand(prev));
      setHasNewWand(true);
    }

    if (sequence === 'wand-only') {
      jumpToReveal();
      return;
    }

    setCeremonyStage('banquet');
    soundEngine.playBanquetApplause();

    const banquetMs = reducedMotion ? 3200 : 5200;
    deliberationTimerRef.current = window.setTimeout(() => {
      enterDormAct();
    }, banquetMs);
  };

  const handleSave = () => {
    const finalHouse = sortingResult ?? selectedHouse;
    updateSettings((prev) => ({
      ...prev,
      hogwartsHouse: finalHouse,
      wandWood: bondedWand.wood,
      wandCore: bondedWand.core,
      wandLength: bondedWand.length,
      wandPerk: bondedWand.perk,
    }));
    setActiveDrawer(null);
  };

  const handleAnswer = (house: HogwartsHouse) => {
    const nextTally = { ...tally, [house]: tally[house] + 1 };
    setTally(nextTally);
    if (currentQIdx < ceremonyQuestions.length - 1) {
      setCurrentQIdx((i) => i + 1);
    } else {
      let bestHouse: Exclude<HogwartsHouse, 'Unsorted'> = 'Slytherin';
      let maxCount = -1;
      (Object.keys(HOGWARTS_HOUSES) as Array<Exclude<HogwartsHouse, 'Unsorted'>>).forEach((h) => {
        if (nextTally[h] > maxCount) {
          maxCount = nextTally[h];
          bestHouse = h;
        }
      });
      setSortingResult(bestHouse);
      triggerGrandReveal(bestHouse, true, 'full');
    }
  };

  const perkParts = bondedWand.perk.split(':');
  const perkTitle = perkParts.length > 1 ? perkParts[0].trim() : 'Magical Resonance';
  const perkBody = perkParts.length > 1 ? perkParts.slice(1).join(':').trim() : bondedWand.perk;

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
    >
      {/* Dynamic House Chamber Spotlight */}
      <div
        className="pointer-events-none fixed inset-0 transition-all duration-700"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${activeAmbience.glow} 0%, rgba(10,8,7,0.3) 48%, transparent 72%)`,
        }}
      />

      {/* Floating Candlelit Embers across the Chamber */}
      {!reducedMotion && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          {CEREMONY_EMBERS.map((ember) => (
            <motion.span
              key={ember.id}
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: [0, 0.75, 0], y: -220 }}
              transition={{
                duration: ember.dur,
                delay: ember.delay,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              className="absolute rounded-full"
              style={{
                left: ember.left,
                top: ember.top,
                width: ember.size,
                height: ember.size,
                backgroundColor: activeAmbience.secondary,
                boxShadow: `0 0 8px ${activeAmbience.primary}`,
              }}
            />
          ))}
        </div>
      )}

      {/* Main Ceremonial Frame */}
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={`relative w-full border bg-[#110e0c]/96 text-[#f5ebd6] shadow-[0_24px_80px_rgba(0,0,0,0.85)] transition-all duration-500 ${
          ceremonyStage === 'banquet' || ceremonyStage === 'dorm'
            ? 'max-w-5xl p-3 md:p-5'
            : 'max-w-3xl p-6 md:p-8'
        }`}
        style={{ borderColor: activeAmbience.border }}
      >
        {/* Ceremonial Brass Corner Filigree Brackets */}
        <span className="pointer-events-none absolute top-2 left-2 h-5 w-5 border-t-2 border-l-2 border-[#c4a872]/70" />
        <span className="pointer-events-none absolute top-2 right-2 h-5 w-5 border-t-2 border-r-2 border-[#c4a872]/70" />
        <span className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 border-b-2 border-l-2 border-[#c4a872]/70" />
        <span className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 border-b-2 border-r-2 border-[#c4a872]/70" />

        {!isMandatory && ceremonyStage !== 'banquet' && ceremonyStage !== 'dorm' && (
          <button
            type="button"
            onClick={() => setActiveDrawer(null)}
            aria-label="Close"
            className="absolute top-5 right-5 p-1.5 text-[#a8997e] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}

        {ceremonyStage !== 'banquet' && ceremonyStage !== 'dorm' && (
          <div className="text-center">
            <div className="inline-flex items-center justify-center border border-[#c4a872]/45 bg-[#1a1510] p-3 shadow-inner">
              <Wand2 className="h-6 w-6 text-[#d8bd84]" />
            </div>
            <h2 className="font-display mt-3 text-2xl font-semibold tracking-wide text-[#efe5d0] md:text-3xl">
              {isMandatory
                ? 'The Hogwarts Sorting & Wand Ceremony'
                : 'Hogwarts House & Wand Awakening'}
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-xs text-[#b5a58a]">
              {isMandatory
                ? 'Claim your Hogwarts House or undergo the Sorting Trials so a wand and its enchantment may awaken in your hand.'
                : 'Step forward to proclaim a House alignment, awaken your wand, or draw a new wand through the Sorting Ceremony.'}
            </p>
          </div>
        )}

        {/* Mode Selector */}
        {ceremonyStage !== 'banquet' && ceremonyStage !== 'dorm' && (
          <div className="mt-5 flex justify-center gap-3 border-b border-[#c4a872]/15 pb-4">
            <button
              type="button"
              onClick={() => {
                clearDeliberationTimer();
                setSortingMode('choose');
                setSortingResult(null);
                setCeremonyStage('select');
              }}
              className={`border px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                sortingMode === 'choose'
                  ? 'border-[#c4a872] bg-[#2a2115] text-[#f5ebd6]'
                  : 'border-[#c4a872]/20 bg-[#17130f] text-[#9b8d74] hover:border-[#c4a872]/40'
              }`}
            >
              Choose House
            </button>
            <button
              type="button"
              onClick={() => {
                setSortingMode('ceremony');
                startFreshCeremony();
              }}
              className={`flex items-center gap-1.5 border px-4 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                sortingMode === 'ceremony'
                  ? 'border-[#c4a872] bg-[#2a2115] text-[#f5ebd6]'
                  : 'border-[#c4a872]/20 bg-[#17130f] text-[#9b8d74] hover:border-[#c4a872]/40'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#c4a872]" />
              Sorting Ceremony Quiz
            </button>
          </div>
        )}

        <div
          className={
            ceremonyStage === 'banquet' || ceremonyStage === 'dorm'
              ? 'text-xs'
              : 'diary-scroll mt-5 max-h-[65vh] overflow-y-auto pr-1 text-xs'
          }
        >
          {/* ACT I: GREAT HALL BANQUET APPLAUSE */}
          {ceremonyStage === 'banquet' && (
            <BanquetApplauseScene
              house={activeHouseKey}
              reducedMotion={reducedMotion}
              onNextAct={enterDormAct}
              onSkipToNext={jumpToReveal}
            />
          )}

          {/* ACT II: ENTERING HOUSE DORM / COMMON ROOM */}
          {ceremonyStage === 'dorm' && (
            <DormEntranceScene
              house={activeHouseKey}
              reducedMotion={reducedMotion}
              onSkipToNext={jumpToReveal}
            />
          )}

          {/* STAGE 3: GRAND HOUSE & WAND REVEAL */}
          {ceremonyStage === 'reveal' && (
            <motion.div
              key={`reveal-stage-${revealKey}`}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {/* House Proclamation Hero */}
              <div
                className="relative overflow-hidden border p-6 text-center"
                style={{
                  borderColor: activeAmbience.border,
                  background: `linear-gradient(180deg, ${activeAmbience.surface} 0%, rgba(16, 13, 11, 0.98) 100%)`,
                }}
              >
                {!reducedMotion && (
                  <>
                    <motion.div
                      initial={{ scale: 0.35, opacity: 0.85 }}
                      animate={{ scale: 2.6, opacity: 0 }}
                      transition={{ duration: 1.05, ease: 'easeOut' }}
                      className="pointer-events-none absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                      style={{ borderColor: activeAmbience.primary }}
                    />
                    <motion.div
                      initial={{ opacity: 0.7 }}
                      animate={{ opacity: 0 }}
                      transition={{ duration: 0.85 }}
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${activeAmbience.glow}, transparent 68%)`,
                      }}
                    />
                  </>
                )}
                <motion.div
                  initial={reducedMotion ? false : { scale: 0.72, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 flex flex-col items-center"
                >
                  <HouseCrestEmblem house={activeHouseKey} size={76} />
                  <p className="mt-3 text-[11px] tracking-[0.2em] text-[#d6c299] uppercase">
                    {sortingResult ? 'The Sorting Hat Proclaims' : 'House Proclamation'} ·{' '}
                    {HOGWARTS_HOUSES[activeHouseKey].mascot}
                  </p>
                  <h3 className="font-display mt-1.5 text-3xl font-semibold tracking-wide text-[#fff7e5] md:text-4xl">
                    {activeHouseKey}
                  </h3>
                  <div className="mt-2 flex items-center justify-center gap-3 text-[#c4a872]/55">
                    <span className="h-px w-12 bg-current" />
                    <Sparkles className="h-3.5 w-3.5 text-[#d9c088]" />
                    <span className="h-px w-12 bg-current" />
                  </div>
                  <p className="mt-2 text-xs italic text-[#e5d8bd]">
                    {HOGWARTS_HOUSES[activeHouseKey].motto}
                  </p>
                  <p className="mt-2 max-w-md text-[11px] leading-relaxed text-[#cbb994]">
                    {activeAmbience.hallTitle} · {activeAmbience.whisper}
                  </p>
                </motion.div>
              </div>

              {/* Grand Wand Awakening Reveal */}
              <motion.div
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: reducedMotion ? 0 : 0.2 }}
                className="space-y-4 border border-[#c4a872]/45 bg-[#16120f] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#d5ba82]" />
                    <h4 className="font-display text-base font-semibold text-[#f3e6cc]">
                      {hasNewWand || isMandatory ? 'The Wand Has Chosen You' : 'Your Awakened Wand'}
                    </h4>
                  </div>
                  <span className="text-[11px] text-[#b8a582]">
                    {hasNewWand || isMandatory ? 'Drawn to Your Hand' : 'Resonating in Your Hand'}
                  </span>
                </div>

                <WandArtwork
                  wood={bondedWand.wood}
                  core={bondedWand.core}
                  animateReveal={true}
                  reducedMotion={reducedMotion}
                />

                <div className="grid grid-cols-3 gap-3 text-center">
                  {[
                    { label: 'Wood', value: bondedWand.wood, delay: 0.25 },
                    { label: 'Core', value: bondedWand.core, delay: 0.35 },
                    { label: 'Length', value: bondedWand.length, delay: 0.45 },
                  ].map((item) => (
                    <motion.div
                      key={`${revealKey}-${item.label}`}
                      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: reducedMotion ? 0 : item.delay }}
                      className="border border-[#c4a872]/25 bg-[#110e0c] p-2.5"
                    >
                      <span className="block text-[11px] text-[#8f826b]">{item.label}</span>
                      <span className="mt-0.5 block text-xs font-medium text-[#f5ebd6]">
                        {item.value}
                      </span>
                    </motion.div>
                  ))}
                </div>

                <motion.div
                  key={`${revealKey}-perk`}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: reducedMotion ? 0 : 0.55 }}
                  className="border border-[#c4a872]/30 bg-[#110e0c] p-3.5"
                >
                  <p className="text-[11px] font-medium text-[#d4b67a]">
                    Active Chat Perk · {perkTitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#efe3c8]">{perkBody}</p>
                </motion.div>

                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => triggerGrandReveal(activeHouseKey, false, 'full')}
                    className="flex items-center gap-1.5 border border-[#c4a872]/35 px-3.5 py-1.5 text-[11px] text-[#d4bc8c] whitespace-nowrap shrink-0 transition-colors hover:bg-[#231c15]"
                  >
                    <Sparkles className="h-3 w-3" />
                    Replay Banquet &amp; Dorm
                  </button>
                  <button
                    type="button"
                    onClick={() => triggerGrandReveal(activeHouseKey, true, 'wand-only')}
                    className="flex items-center gap-1.5 border border-[#c4a872]/35 px-3.5 py-1.5 text-[11px] text-[#d4bc8c] whitespace-nowrap shrink-0 transition-colors hover:bg-[#231c15]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Draw Different Wand
                  </button>
                  {sortingMode === 'ceremony' && (
                    <button
                      type="button"
                      onClick={startFreshCeremony}
                      className="border border-[#c4a872]/35 px-3.5 py-1.5 text-[11px] text-[#d4bc8c] whitespace-nowrap shrink-0 transition-colors hover:bg-[#231c15]"
                    >
                      Retake Ceremony (New Questions)
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}

          {/* STAGE 1: HOUSE SELECTION OR SORTING QUIZ */}
          {ceremonyStage === 'select' && (
            <motion.div
              key={`select-stage-${sortingMode}`}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              {sortingMode === 'choose' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(Object.keys(HOGWARTS_HOUSES) as Array<Exclude<HogwartsHouse, 'Unsorted'>>).map(
                    (houseKey) => {
                      const meta = HOGWARTS_HOUSES[houseKey];
                      const amb = HOUSE_AMBIENCE[houseKey];
                      const isSelected = selectedHouse === houseKey;
                      return (
                        <motion.button
                          key={houseKey}
                          type="button"
                          whileHover={reducedMotion ? undefined : { y: -2 }}
                          whileTap={reducedMotion ? undefined : { scale: 0.985 }}
                          onClick={() => {
                            setSelectedHouse(houseKey);
                            setSortingResult(null);
                          }}
                          style={
                            isSelected
                              ? {
                                  borderColor: amb.border,
                                  background: `linear-gradient(155deg, ${amb.surface} 0%, rgba(20, 17, 14, 0.96) 100%)`,
                                }
                              : undefined
                          }
                          className={`relative flex flex-col justify-between overflow-hidden border p-4 text-left transition-colors ${
                            isSelected
                              ? 'shadow-lg'
                              : 'border-[#c4a872]/20 bg-[#16130f] hover:border-[#c4a872]/45 hover:bg-[#1b1712]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <HouseCrestEmblem house={houseKey} size={48} />
                              {isSelected && <Check className="h-4 w-4 text-[#e5c98e]" />}
                            </div>
                            <h3 className="font-display mt-2.5 text-lg font-medium text-[#f5ebd6]">
                              {meta.name}
                            </h3>
                            <p className="mt-0.5 text-[11px] italic text-[#b6a68b]">{meta.motto}</p>
                            <p className="mt-2 text-[11px] leading-relaxed text-[#d4c7ad]">
                              {meta.description}
                            </p>
                          </div>
                        </motion.button>
                      );
                    },
                  )}
                </div>
              )}

              {sortingMode === 'ceremony' && (
                <div className="border border-[#c4a872]/30 bg-[#16130f] p-6 text-center">
                  {/* Ceremonial step progress bar */}
                  <div className="mx-auto mb-5 flex max-w-xs items-center justify-center gap-2">
                    {ceremonyQuestions.map((q, qi) => (
                      <div
                        key={q.id}
                        className={`h-1 flex-1 transition-colors ${
                          qi <= currentQIdx ? 'bg-[#c4a872]' : 'bg-[#c4a872]/20'
                        }`}
                      />
                    ))}
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={ceremonyQuestions[currentQIdx].id}
                      initial={reducedMotion ? false : { opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, x: -16 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="space-y-4"
                    >
                      <p className="font-display text-sm tracking-wide text-[#d4c2a0] tabular-nums">
                        Trial {currentQIdx + 1} of {ceremonyQuestions.length}
                      </p>
                      <p className="font-serif text-base italic text-[#f5ebd6]">
                        &ldquo;{ceremonyQuestions[currentQIdx].prompt}&rdquo;
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 pt-2">
                        {ceremonyQuestions[currentQIdx].options.map((opt, oi) => (
                          <button
                            key={oi}
                            type="button"
                            onClick={() => handleAnswer(opt.house)}
                            className="border border-[#c4a872]/25 bg-[#1e1812] px-4 py-3 text-left text-xs text-[#ece0c8] transition-colors hover:border-[#c4a872]/65 hover:bg-[#2b2219]"
                          >
                            {opt.text}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}

              {/* Returning users see their currently bonded wand below */}
              {!isMandatory && (
                <div className="space-y-3 border border-[#c4a872]/35 bg-[#16120f] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display flex items-center gap-2 text-sm font-semibold tracking-wide text-[#eadbc0]">
                      <Award className="h-4 w-4 text-[#c4a872]" />
                      Your Bonded Wand
                    </h3>
                    <button
                      type="button"
                      onClick={() => triggerGrandReveal(activeHouseKey, true, 'wand-only')}
                      className="flex items-center gap-1.5 border border-[#c4a872]/35 bg-[#1c1610] px-2.5 py-1 text-[11px] text-[#e1c68c] whitespace-nowrap shrink-0 transition-colors hover:border-[#c4a872]/65 hover:bg-[#281f15]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Awaken New Wand
                    </button>
                  </div>
                  <WandArtwork
                    wood={bondedWand.wood}
                    core={bondedWand.core}
                    animateReveal={false}
                    reducedMotion={reducedMotion}
                  />
                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-[#b5a58a]">
                    <div className="border border-[#c4a872]/20 bg-[#110e0c] p-2">
                      <span className="block text-[#8f826b]">Wood</span>
                      <span className="font-medium text-[#f5ebd6]">{bondedWand.wood}</span>
                    </div>
                    <div className="border border-[#c4a872]/20 bg-[#110e0c] p-2">
                      <span className="block text-[#8f826b]">Core</span>
                      <span className="font-medium text-[#f5ebd6]">{bondedWand.core}</span>
                    </div>
                    <div className="border border-[#c4a872]/20 bg-[#110e0c] p-2">
                      <span className="block text-[#8f826b]">Length</span>
                      <span className="font-medium text-[#f5ebd6]">{bondedWand.length}</span>
                    </div>
                  </div>
                  <div className="border border-[#c4a872]/25 bg-[#110e0c] p-3">
                    <p className="text-[11px] font-medium text-[#d4b67a]">
                      Active Chat Perk · {perkTitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#efe3c8]">{perkBody}</p>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </div>

        {/* Footer Actions */}
        {ceremonyStage !== 'banquet' && ceremonyStage !== 'dorm' && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#c4a872]/15 pt-4">
            <div className="flex items-center gap-2">
              {ceremonyStage === 'reveal' && (
                <button
                  type="button"
                  onClick={() => {
                    setCeremonyStage('select');
                    if (sortingMode === 'ceremony') {
                      startFreshCeremony();
                    }
                  }}
                  className="flex items-center gap-1 border border-[#c4a872]/25 px-3.5 py-2 text-xs text-[#b5a58a] whitespace-nowrap shrink-0 hover:bg-[#1a1612] hover:text-[#f5ebd6]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Back
                </button>
              )}
              {!isMandatory && (
                <button
                  type="button"
                  onClick={() => setActiveDrawer(null)}
                  className="border border-[#c4a872]/20 px-4 py-2 text-xs text-[#a8997e] whitespace-nowrap shrink-0 hover:bg-[#1a1612]"
                >
                  Cancel
                </button>
              )}
            </div>

            {ceremonyStage === 'select' && sortingMode === 'choose' ? (
              <button
                type="button"
                onClick={() =>
                  triggerGrandReveal(
                    selectedHouse === 'Unsorted' ? 'Slytherin' : selectedHouse,
                    false,
                    'full',
                  )
                }
                className="ml-auto flex items-center gap-2 border border-[#c4a872]/70 bg-[#2d2316] px-6 py-2.5 text-xs font-medium text-[#faf0dc] whitespace-nowrap shrink-0 transition-colors hover:bg-[#3d3120]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#d7be89]" />
                Enter Great Hall &amp; Awaken Wand
              </button>
            ) : ceremonyStage === 'reveal' ? (
              <button
                type="button"
                onClick={handleSave}
                className="ml-auto border border-[#c4a872]/70 bg-[#2d2316] px-6 py-2.5 text-xs font-medium text-[#faf0dc] whitespace-nowrap shrink-0 transition-colors hover:bg-[#3d3120]"
              >
                {isMandatory
                  ? 'Bind with Wand & Enter Diary'
                  : hasNewWand
                    ? 'Save House & New Wand'
                    : 'Save House Alignment'}
              </button>
            ) : (
              <p className="ml-auto text-[11px] italic text-[#9b8d74]">
                Answer the Sorting Trials to reveal your house &amp; wand
              </p>
            )}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
