import { useState } from 'react';
import { LogIn, LogOut, ShieldCheck, Trash2, UploadCloud, X } from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';

export function AccountDrawer() {
  const {
    activeDrawer,
    setActiveDrawer,
    sessionMode,
    user,
    entries,
    signInWithGoogle,
    signOutAccount,
    clearGuestSession,
    guestImportOffer,
    confirmImportGuestDiary,
    dismissImportGuestDiary,
  } = useDiary();

  const [confirmClearGuest, setConfirmClearGuest] = useState(false);

  return (
    <>
      {/* Explicit Guest Diary Import Confirmation Dialog after Google Sign-In */}
      {guestImportOffer && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-6">
          <div className="w-full max-w-md border border-[#c4a872]/35 bg-[#14110e] p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#e6d2aa]">
              <UploadCloud className="h-5 w-5" />
              <h2 className="font-display text-2xl font-semibold">Import Guest Diary?</h2>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#b9ab92]">
              You wrote {guestImportOffer.entries.length} entries during your guest session. Would you like to import those pages, timestamps, memories, and customisation settings into your Google account?
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={dismissImportGuestDiary}
                className="border border-[#c4a872]/25 px-4 py-2 text-xs text-[#c7b99e] hover:bg-[#1f1a14]"
              >
                Keep Separate
              </button>
              <button
                type="button"
                onClick={() => void confirmImportGuestDiary()}
                className="border border-[#c4a872]/60 bg-[#2a2216] px-4 py-2 text-xs font-medium text-[#f5ebd6] hover:bg-[#3a2e1d]"
              >
                Import into Account
              </button>
            </div>
          </div>
        </div>
      )}

      {activeDrawer === 'account' && (
        <aside
          aria-label="Account and Session Management"
          className="pointer-events-auto fixed top-12 right-0 bottom-0 z-30 flex w-full max-w-sm flex-col border-l border-[#c4a872]/20 bg-[#100e0c]/96 shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#c4a872]/15 px-5 py-4">
            <h2 className="font-display text-xl font-semibold text-[#efe5d0]">
              Keeper &amp; Persistence
            </h2>
            <button
              type="button"
              onClick={() => setActiveDrawer(null)}
              aria-label="Close account drawer"
              className="p-1.5 text-[#a8997e] hover:text-[#f5ebd6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 p-5">
            {sessionMode === 'authenticated' && user ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 border border-[#c4a872]/15 bg-[#16130f] p-4">
                  <ShieldCheck className="h-6 w-6 shrink-0 text-[#c4a872]" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#f5ebd6]">
                      {user.displayName || 'Authenticated Keeper'}
                    </p>
                    <p className="truncate text-xs text-[#9c8e75]">{user.email}</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#a89a82]">
                  Your diary entries ({entries.length}), four-layer memories, and visual settings are securely synchronised with Firestore.
                </p>
                <button
                  type="button"
                  onClick={() => void signOutAccount()}
                  className="flex w-full items-center justify-center gap-2 border border-[#c4a872]/25 bg-[#1b1712] px-4 py-2.5 text-xs font-medium text-[#eadbc0] hover:bg-[#272018]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border border-amber-200/20 bg-[#1a1510] p-4">
                  <p className="text-xs font-medium text-[#ebd8b0]">Temporary Guest Session</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#a89a82]">
                    Your current diary ({entries.length} entries) lives only in this browser session and will be lost when the session ends unless you sign in with Google to import it.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="flex w-full items-center justify-center gap-2 border border-[#c4a872]/60 bg-[#2a2216] px-4 py-2.5 text-xs font-medium text-[#f5ebd6] hover:bg-[#3a2e1d]"
                >
                  <LogIn className="h-4 w-4" />
                  Sign in with Google &amp; Save Diary
                </button>

                {confirmClearGuest ? (
                  <div className="flex items-center justify-between border border-red-400/30 bg-[#221313] px-3 py-2.5 text-xs">
                    <span className="text-red-200">Erase guest pages?</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          clearGuestSession();
                          setConfirmClearGuest(false);
                        }}
                        className="text-red-300 underline"
                      >
                        Erase
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearGuest(false)}
                        className="text-[#b5a58a]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearGuest(true)}
                    className="flex w-full items-center justify-center gap-2 border border-[#c4a872]/20 bg-[#171310] px-4 py-2.5 text-xs text-[#c78c8c] hover:bg-[#221717]"
                  >
                    <Trash2 className="h-4 w-4" />
                    Clear Guest Session
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
