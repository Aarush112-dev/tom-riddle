import { useState } from 'react';
import { Brain, Check, Edit3, Trash2, X } from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';
import { MemoryCategory } from '../types/diary';

const CATEGORIES: MemoryCategory[] = [
  'interest',
  'person',
  'experience',
  'preference',
  'project',
  'fact',
];

export function MemoryDrawer() {
  const {
    activeDrawer,
    setActiveDrawer,
    memories,
    summaries,
    lastContextSources,
    settings,
    updateSettings,
    updateMemoryItem,
    deleteMemoryItem,
    clearAllMemories,
    sessionMode,
  } = useDiary();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCat, setEditCat] = useState<MemoryCategory>('fact');
  const [confirmClear, setConfirmClear] = useState(false);

  if (activeDrawer !== 'memory') return null;

  return (
    <aside
      aria-label="Tom Riddle Long-Term Memory"
      className="pointer-events-auto fixed top-12 right-0 bottom-0 z-30 flex w-full max-w-md flex-col border-l border-[#c4a872]/20 bg-[#100e0c]/96 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#c4a872]/15 px-5 py-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#efe5d0]">
            Memory Architecture
          </h2>
          <p className="text-xs text-[#9c8e75]">
            {sessionMode === 'guest'
              ? 'Temporary session memory only'
              : 'Persistent four-layer consciousness'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          aria-label="Close memory panel"
          className="p-1.5 text-[#a8997e] hover:text-[#f5ebd6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="diary-scroll flex-1 space-y-6 overflow-y-auto px-5 py-4">
        {/* Toggle Long-Term Memory */}
        <div className="flex items-center justify-between border border-[#c4a872]/15 bg-[#16130f] p-3.5">
          <div>
            <p className="text-xs font-medium text-[#eadbc0]">Long-Term Memory</p>
            <p className="text-[11px] text-[#9b8d74]">
              Extract &amp; recall personal facts across sessions
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings((prev) => ({
                ...prev,
                personality: {
                  ...prev.personality,
                  longTermMemoryEnabled: !prev.personality.longTermMemoryEnabled,
                },
              }))
            }
            className={`border px-3 py-1 text-xs transition-colors ${
              settings.personality.longTermMemoryEnabled
                ? 'border-[#c4a872]/60 bg-[#2a2216] text-[#f5ebd6]'
                : 'border-[#c4a872]/20 bg-[#14110e] text-[#8d806a]'
            }`}
          >
            {settings.personality.longTermMemoryEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        {/* Layer 2: Context Entries Used in Last Reply */}
        <section>
          <h3 className="text-xs font-medium text-[#d4be92]">
            Layer 2 · Entries Referenced in Last Reply
          </h3>
          {lastContextSources.length === 0 ? (
            <p className="mt-2 text-xs italic text-[#8a7c65]">
              No earlier pages needed retrieval for the latest exchange.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {lastContextSources.map((src) => (
                <div
                  key={src.entryId}
                  className="border border-[#c4a872]/12 bg-[#16130f] p-2.5 text-xs"
                >
                  <div className="flex justify-between text-[11px] text-[#9b8d74]">
                    <span>
                      Page {src.pageNumber} · {src.author === 'tom' ? 'Tom' : 'You'}
                    </span>
                    <span className="tabular-nums">Relevance {src.score}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[#d8cab0]">{src.excerpt}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Layer 3: Stored Long-Term Memories */}
        <section>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-[#d4be92]">
              Layer 3 · Stored Memories ({memories.length})
            </h3>
            {memories.length > 0 && (
              <div>
                {confirmClear ? (
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        void clearAllMemories();
                        setConfirmClear(false);
                      }}
                      className="text-red-300 underline"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="text-[#9b8d74]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="text-[11px] text-[#a86464] hover:text-red-300"
                  >
                    Clear All
                  </button>
                )}
              </div>
            )}
          </div>

          {memories.length === 0 ? (
            <div className="mt-2 flex items-center gap-2 border border-[#c4a872]/10 bg-[#15120e] p-3 text-xs text-[#8a7c65]">
              <Brain className="h-4 w-4 shrink-0" />
              <span>As you confide in the diary, Tom remembers important details here.</span>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              {memories.map((mem) => {
                const isEditing = editingId === mem.id;
                return (
                  <div
                    key={mem.id}
                    className="border border-[#c4a872]/15 bg-[#16130f] p-3"
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <select
                          value={editCat}
                          onChange={(e) => setEditCat(e.target.value as MemoryCategory)}
                          className="w-full border border-[#c4a872]/25 bg-[#0f0d0b] px-2 py-1 text-xs text-[#efe5d0]"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <textarea
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={2}
                          className="w-full border border-[#c4a872]/25 bg-[#0f0d0b] p-2 text-xs text-[#efe5d0] focus:outline-none"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateMemoryItem(mem.id, editContent, editCat);
                              setEditingId(null);
                            }}
                            className="flex items-center gap-1 bg-[#2a2216] px-2.5 py-1 text-[11px] text-[#f5ebd6]"
                          >
                            <Check className="h-3 w-3" /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="border border-[#c4a872]/20 px-2.5 py-1 text-[11px] text-[#9b8d74]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-[11px] text-[#9b8d74]">
                          <span className="capitalize">{mem.category}</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(mem.id);
                                setEditContent(mem.content);
                                setEditCat(mem.category);
                              }}
                              aria-label="Edit memory"
                              className="p-1 hover:text-[#efe5d0]"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteMemoryItem(mem.id)}
                              aria-label="Delete memory"
                              className="p-1 text-[#a86464] hover:text-red-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#e2d6be]">
                          {mem.content}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Layer 4: Conversation Summaries */}
        <section>
          <h3 className="text-xs font-medium text-[#d4be92]">
            Layer 4 · Condensed Chapter Summaries ({summaries.length})
          </h3>
          {summaries.length === 0 ? (
            <p className="mt-2 text-xs italic text-[#8a7c65]">
              Summaries condense automatically as longer conversations unfold.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {summaries.map((s) => (
                <div
                  key={s.id}
                  className="border border-[#c4a872]/15 bg-[#16130f] p-3 text-xs text-[#d8cab0]"
                >
                  <p className="leading-relaxed">{s.summary}</p>
                  {s.topics.length > 0 && (
                    <p className="mt-1.5 text-[11px] text-[#9b8d74]">
                      Topics: {s.topics.join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
