import { BookOpen, Feather, ShieldCheck } from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';

export function WelcomeOverlay() {
  const { sessionMode, enterGuestMode, signInWithGoogle, errorMessage } = useDiary();

  if (sessionMode !== 'welcome') return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-gradient-to-t from-[#090807]/90 via-[#090807]/55 to-[#090807]/75 p-6">
      <div className="w-full max-w-lg border border-[#c4a872]/25 bg-[#110f0c]/94 p-8 shadow-2xl sm:p-10">
        <p className="font-display text-xs tracking-[0.26em] text-[#c4a872]/80 uppercase">
          1943 · Vauxhall Road &amp; Hogwarts
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#f2e8d4] sm:text-5xl">
          Tom Riddle&apos;s Diary
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#b9ab92]">
          A worn black leather-bound volume lies undisturbed upon the desk. Its pages appear blank, yet an observant mind lingers within the ink, waiting to answer what you write.
        </p>

        {errorMessage && (
          <div className="mt-4 border border-red-400/35 bg-[#241313] px-3.5 py-2 text-xs text-red-200">
            {errorMessage}
          </div>
        )}

        <div className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="flex items-center justify-center gap-2.5 border border-[#c4a872]/60 bg-[#2a2115] px-5 py-3 text-sm font-medium text-[#f5ebd6] transition-colors hover:bg-[#382c1c] focus-visible:outline-2 focus-visible:outline-amber-200"
          >
            <ShieldCheck className="h-4 w-4 text-[#d6ba82]" />
            Sign in with Google to Keep Your Diary
          </button>

          <button
            type="button"
            onClick={enterGuestMode}
            className="flex items-center justify-center gap-2.5 border border-[#c4a872]/25 bg-[#171411] px-5 py-3 text-sm font-medium text-[#d8cab0] transition-colors hover:border-[#c4a872]/50 hover:bg-[#201c17] focus-visible:outline-2 focus-visible:outline-amber-200"
          >
            <Feather className="h-4 w-4 text-[#b39a6a]" />
            Continue as Guest
          </button>
        </div>

        <div className="mt-6 flex items-start gap-2.5 border-t border-[#c4a872]/15 pt-4 text-xs leading-relaxed text-[#8d806a]">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#a48e64]" />
          <p>
            Google accounts synchronise your entries, long-term memory, and environment across devices. Guest sessions store writings temporarily in this browser only and can be imported later if you sign in.
          </p>
        </div>
      </div>
    </div>
  );
}
