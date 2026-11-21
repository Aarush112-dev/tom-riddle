import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Download,
  Edit3,
  FileJson,
  FileText,
  PenTool,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDiary } from '../contexts/DiaryContext';
import { decompressStrokesFromStorage } from '../services/diaryStorage';
import { renderStrokesToPreviewCanvas } from '../three/strokeRenderer';
import { StoredStroke } from '../types/diary';
import {
  exportDiaryAsJson,
  exportDiaryAsPdf,
  exportDiaryAsText,
} from '../utils/exportDiary';

function HandwrittenThumbnail({
  strokes,
  pageNumber,
  pageBg,
}: {
  strokes: StoredStroke[];
  pageNumber: number;
  pageBg: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || strokes.length === 0) return;
    const decoded = decompressStrokesFromStorage(strokes, pageNumber);
    renderStrokesToPreviewCanvas(el, decoded, pageBg);
  }, [strokes, pageNumber, pageBg]);

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={480}
      className="mt-2 h-36 w-28 border border-[#c4a872]/30 object-contain shadow-md"
    />
  );
}

export function ArchiveDrawer() {
  const {
    activeDrawer,
    setActiveDrawer,
    entries,
    memories,
    summaries,
    settings,
    sessionMode,
    viewArchivedExchange,
    updateEntryContent,
    deleteEntry,
  } = useDiary();

  const [query, setQuery] = useState('');
  const [authorFilter, setAuthorFilter] = useState<'all' | 'user' | 'tom'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [expandedInkIds, setExpandedInkIds] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const now = Date.now();
    const q = query.trim().toLowerCase();
    return [...entries]
      .sort((a, b) => a.displayTimestamp - b.displayTimestamp)
      .filter((e) => {
        if (authorFilter !== 'all' && e.author !== authorFilter) return false;
        if (dateFilter === 'today') {
          const d = new Date(e.displayTimestamp);
          const t = new Date();
          if (d.toDateString() !== t.toDateString()) return false;
        } else if (dateFilter === '7d' && now - e.displayTimestamp > 7 * 86400000) {
          return false;
        } else if (dateFilter === '30d' && now - e.displayTimestamp > 30 * 86400000) {
          return false;
        }
        if (q && !e.content.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [entries, query, authorFilter, dateFilter]);

  if (activeDrawer !== 'archive') return null;

  const isAuth = sessionMode === 'authenticated';

  return (
    <aside
      aria-label="Chronological Diary Archive"
      className="pointer-events-auto fixed top-12 right-0 bottom-0 z-30 flex w-full max-w-md flex-col border-l border-[#c4a872]/20 bg-[#100e0c]/96 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-[#c4a872]/15 px-5 py-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#efe5d0]">
            Chronological Archive
          </h2>
          <p className="text-xs text-[#9c8e75] tabular-nums">
            {entries.length} preserved entries
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveDrawer(null)}
          aria-label="Close archive"
          className="p-1.5 text-[#a8997e] hover:text-[#f5ebd6]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Search & Filters */}
      <div className="space-y-3 border-b border-[#c4a872]/15 px-5 py-3.5">
        <div className="flex items-center gap-2 border border-[#c4a872]/20 bg-[#171410] px-3 py-2">
          <Search className="h-3.5 w-3.5 text-[#9c8e75]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search words in the diary..."
            className="w-full bg-transparent text-xs text-[#efe5d0] placeholder:text-[#7e715b] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 border border-[#c4a872]/15 bg-[#161310] p-0.5 text-[11px]">
            {(['all', 'user', 'tom'] as const).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setAuthorFilter(a)}
                className={`px-2.5 py-1 transition-colors ${
                  authorFilter === a
                    ? 'bg-[#2a2216] text-[#f5ebd6]'
                    : 'text-[#9b8d74] hover:text-[#e5d8bf]'
                }`}
              >
                {a === 'all' ? 'All' : a === 'user' ? 'Yours' : 'Tom Riddle'}
              </button>
            ))}
          </div>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
            aria-label="Filter by date"
            className="border border-[#c4a872]/20 bg-[#171410] px-2.5 py-1 text-[11px] text-[#d8cab0] focus:outline-none"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="7d">Past 7 Days</option>
            <option value="30d">Past 30 Days</option>
          </select>
        </div>
      </div>

      {/* Entries List */}
      <div className="diary-scroll flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {filtered.length === 0 ? (
          <p className="py-12 text-center text-xs italic text-[#8a7c65]">
            No matching passages found within the parchment.
          </p>
        ) : (
          filtered.map((entry) => {
            const isTom = entry.author === 'tom';
            const isEditing = editingId === entry.id;
            const hasHandwriting = Boolean(entry.strokes && entry.strokes.length > 0);
            const showInkPreview = expandedInkIds[entry.id] ?? hasHandwriting;

            return (
              <div
                key={entry.id}
                className="border border-[#c4a872]/15 bg-[#16130f] p-3.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9f9178]">
                  <span>
                    {isTom ? 'T. M. Riddle' : 'Your Ink'} · Page {entry.pageNumber} ·{' '}
                    {new Date(entry.displayTimestamp).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                  <div className="flex items-center gap-1">
                    {hasHandwriting && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedInkIds((prev) => ({
                            ...prev,
                            [entry.id]: !showInkPreview,
                          }))
                        }
                        title="Toggle original handwritten strokes preview"
                        className="flex items-center gap-0.5 px-1.5 py-0.5 text-[#b5a589] hover:bg-[#262018]"
                      >
                        <PenTool className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => viewArchivedExchange(entry)}
                      title="Inspect this passage on the 3D diary parchment"
                      className="flex items-center gap-0.5 px-1.5 py-0.5 text-[#cbb891] hover:bg-[#262018]"
                    >
                      View <ArrowUpRight className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(entry.id);
                        setEditText(entry.content);
                      }}
                      aria-label="Edit entry"
                      className="p-1 text-[#9f9178] hover:text-[#efe5d0]"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteEntry(entry.id)}
                      aria-label="Delete entry"
                      className="p-1 text-[#a86464] hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mt-2 space-y-2">
                    <textarea
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={4}
                      className="w-full border border-[#c4a872]/30 bg-[#0f0d0b] p-2 text-xs text-[#efe5d0] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateEntryContent(entry.id, editText);
                          setEditingId(null);
                        }}
                        className="flex items-center gap-1 bg-[#2a2216] px-2.5 py-1 text-[11px] text-[#f5ebd6]"
                      >
                        <Check className="h-3 w-3" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="border border-[#c4a872]/20 px-2.5 py-1 text-[11px] text-[#b5a58a]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex items-start gap-3">
                    {hasHandwriting && showInkPreview && entry.strokes && (
                      <HandwrittenThumbnail
                        strokes={entry.strokes}
                        pageNumber={entry.pageNumber}
                        pageBg={settings.diaryAppearance.pageColor}
                      />
                    )}
                    <p className="flex-1 whitespace-pre-wrap text-xs leading-relaxed text-[#e2d6be]">
                      {entry.content}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Exports */}
      <div className="border-t border-[#c4a872]/15 bg-[#13110e] px-5 py-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#d8cab0]">Export Diary</span>
          {!isAuth && (
            <span className="text-[11px] text-[#9b8d74]">Sign in with Google to export</span>
          )}
        </div>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={!isAuth || entries.length === 0}
            onClick={() => exportDiaryAsPdf(entries)}
            className="flex items-center justify-center gap-1.5 border border-[#c4a872]/25 bg-[#1b1712] px-2 py-2 text-[11px] text-[#eadbc0] hover:bg-[#262018] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            disabled={!isAuth || entries.length === 0}
            onClick={() => exportDiaryAsText(entries)}
            className="flex items-center justify-center gap-1.5 border border-[#c4a872]/25 bg-[#1b1712] px-2 py-2 text-[11px] text-[#eadbc0] hover:bg-[#262018] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FileText className="h-3.5 w-3.5" />
            Text
          </button>
          <button
            type="button"
            disabled={!isAuth || entries.length === 0}
            onClick={() =>
              exportDiaryAsJson({ entries, memories, summaries, settings })
            }
            className="flex items-center justify-center gap-1.5 border border-[#c4a872]/25 bg-[#1b1712] px-2 py-2 text-[11px] text-[#eadbc0] hover:bg-[#262018] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FileJson className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>
    </aside>
  );
}
