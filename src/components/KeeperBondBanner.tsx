import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, Wand2 } from 'lucide-react';
import { HOGWARTS_HOUSES } from '../constants/presets';
import { useDiary } from '../contexts/DiaryContext';
import { HogwartsHouse } from '../types/diary';

export function KeeperBondBanner() {
  const { sessionMode, settings, setActiveDrawer } = useDiary();
  const [expanded, setExpanded] = useState(true);

  if (sessionMode === 'welcome' || settings.hogwartsHouse === 'Unsorted') {
    return null;
  }

  const houseMeta =
    HOGWARTS_HOUSES[settings.hogwartsHouse as Exclude<HogwartsHouse, 'Unsorted'>];
  const perkParts = settings.wandPerk.split(':');
  const perkTitle = perkParts.length > 1 ? perkParts[0].trim() : 'Wand Resonance';
  const perkDesc =
    perkParts.length > 1 ? perkParts.slice(1).join(':').trim() : settings.wandPerk;

  return (
    <div className="pointer-events-auto fixed top-14 left-3 z-20 max-w-[270px] border border-[#c4a872]/30 bg-[#110e0b]/92 text-xs text-[#efe5d0] shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={() => setActiveDrawer('house')}
          className="flex min-w-0 items-center gap-1.5 text-left transition-colors hover:text-[#f8eed9]"
          title="View Hogwarts House & Bonded Wand"
        >
          <span className="text-sm leading-none">{houseMeta?.crestSymbol ?? '✨'}</span>
          <span className="font-display truncate text-xs font-medium text-[#eadbc0]">
            {settings.hogwartsHouse}
          </span>
          <span className="text-[#7c6e57]">·</span>
          <span className="truncate text-[11px] text-[#c4a872]">{perkTitle}</span>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-label={expanded ? 'Collapse wand perk details' : 'Expand wand perk details'}
          className="shrink-0 p-0.5 text-[#9b8d74] hover:text-[#f5ebd6]"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="space-y-2 border-t border-[#c4a872]/15 px-3 py-2.5 text-[11px]">
          <div className="flex items-center gap-1.5 text-[#d7c7a7]">
            <Wand2 className="h-3.5 w-3.5 shrink-0 text-[#c4a872]" />
            <span>
              {settings.wandLength} {settings.wandWood}, {settings.wandCore}
            </span>
          </div>
          <div className="border border-[#c4a872]/20 bg-[#181410] p-2">
            <p className="flex items-center gap-1 text-[10px] font-medium tracking-wider text-[#c4a872] uppercase">
              <Sparkles className="h-3 w-3" />
              Active Chat Perk · {perkTitle}
            </p>
            <p className="mt-1 leading-relaxed text-[#cfc1a5]">{perkDesc}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveDrawer('house')}
            className="w-full border border-[#c4a872]/25 bg-[#1b1611] py-1 text-[10px] font-medium text-[#d8c8a8] transition-colors hover:border-[#c4a872]/55 hover:text-[#f5ebd6]"
          >
            House &amp; Sorting Ceremony
          </button>
        </div>
      )}
    </div>
  );
}
