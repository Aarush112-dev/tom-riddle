import { HOGWARTS_HOUSES } from '../constants/presets';
import { useDiary } from '../contexts/DiaryContext';
import { HogwartsHouse } from '../types/diary';

export function TopBar() {
  const {
    sessionMode,
    user,
    activeDrawer,
    setActiveDrawer,
    settings,
    updateSettings,
    signInWithGoogle,
  } = useDiary();

  if (sessionMode === 'welcome') return null;

  const toggleDrawer = (target: 'archive' | 'memory' | 'customize' | 'account' | 'house') => {
    setActiveDrawer(activeDrawer === target ? null : target);
  };

  const houseMeta =
    settings.hogwartsHouse !== 'Unsorted'
      ? HOGWARTS_HOUSES[settings.hogwartsHouse as Exclude<HogwartsHouse, 'Unsorted'>]
      : null;

  return (
    <header className="pointer-events-auto fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-8 border-b border-[#c4a872]/15 bg-[#0c0a08]/88 px-6 py-3">
      {/* Zone 1: Single-element brand wordmark */}
      <span className="font-display text-lg font-semibold tracking-wide text-[#eadbc0] whitespace-nowrap shrink-0">
        Tom Riddle&apos;s Diary
      </span>

      {/* Zone 2: Concise single-line navigation links */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#b5a58a]">
        <button
          type="button"
          onClick={() => toggleDrawer('house')}
          title={settings.wandPerk}
          className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-[#f5ebd6] ${
            activeDrawer === 'house' ? 'text-[#f5ebd6] underline underline-offset-4' : ''
          }`}
        >
          {houseMeta ? (
            <>
              <span>{houseMeta.crestSymbol}</span>
              <span>{settings.hogwartsHouse} · {settings.wandWood} Wand</span>
            </>
          ) : (
            <span>Hogwarts House</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => toggleDrawer('archive')}
          className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#f5ebd6] ${
            activeDrawer === 'archive' ? 'text-[#f5ebd6] underline underline-offset-4' : ''
          }`}
        >
          Archive
        </button>
        <button
          type="button"
          onClick={() => toggleDrawer('memory')}
          className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#f5ebd6] ${
            activeDrawer === 'memory' ? 'text-[#f5ebd6] underline underline-offset-4' : ''
          }`}
        >
          Memory
        </button>
        <button
          type="button"
          onClick={() => toggleDrawer('customize')}
          className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#f5ebd6] ${
            activeDrawer === 'customize' ? 'text-[#f5ebd6] underline underline-offset-4' : ''
          }`}
        >
          Customise
        </button>
        <button
          type="button"
          onClick={() =>
            updateSettings((prev) => ({
              ...prev,
              environment: { ...prev.environment, fallback2D: !prev.environment.fallback2D },
            }))
          }
          className="whitespace-nowrap shrink-0 transition-colors hover:text-[#f5ebd6]"
        >
          {settings.environment.fallback2D ? '3D View' : '2D Reading'}
        </button>
      </nav>

      {/* Zone 3: Single primary account action */}
      <div className="flex items-center gap-3 shrink-0">
        {sessionMode === 'authenticated' && user ? (
          <button
            type="button"
            onClick={() => toggleDrawer('account')}
            className="border border-[#c4a872]/30 bg-[#181410] px-4 py-1.5 text-xs font-medium text-[#eadbc0] transition-colors hover:border-[#c4a872]/60 whitespace-nowrap shrink-0"
          >
            {user.displayName?.split(' ')[0] || 'Account'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => toggleDrawer('account')}
            onDoubleClick={() => void signInWithGoogle()}
            className="border border-[#c4a872]/35 bg-[#1b1611] px-4 py-1.5 text-xs font-medium text-[#eadbc0] transition-colors hover:border-[#c4a872]/70 whitespace-nowrap shrink-0"
          >
            Guest Session
          </button>
        )}
      </div>
    </header>
  );
}
