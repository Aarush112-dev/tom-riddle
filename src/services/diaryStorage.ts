import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS } from '../constants/presets';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ConversationSummary,
  DiaryEntry,
  DiaryMemory,
  DiarySettings,
  HandwritingPoint,
  HandwritingStroke,
  StoredStroke,
} from '../types/diary';

const GUEST_ENTRIES_KEY = 'riddle_diary_guest_entries_v1';
const GUEST_MEMORIES_KEY = 'riddle_diary_guest_memories_v1';
const GUEST_SUMMARIES_KEY = 'riddle_diary_guest_summaries_v1';
const GUEST_SETTINGS_KEY = 'riddle_diary_guest_settings_v1';

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function createEntityId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

function simplifyPoints(points: HandwritingPoint[], minDist = 0.0045): HandwritingPoint[] {
  if (points.length <= 3) return points;
  const result: HandwritingPoint[] = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const pt = points[i];
    if (Math.hypot(pt.x - last.x, pt.y - last.y) >= minDist) {
      result.push(pt);
      last = pt;
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

export function compressStrokesForStorage(strokes: HandwritingStroke[]): StoredStroke[] {
  return strokes.slice(0, 380).map((s) => {
    const simplified = simplifyPoints(s.points);
    const pts: number[] = [];
    for (const pt of simplified) {
      pts.push(
        Math.max(0, Math.min(1000, Math.round(pt.x * 1000))),
        Math.max(0, Math.min(1000, Math.round(pt.y * 1000))),
        Math.max(5, Math.min(100, Math.round(pt.p * 100))),
      );
    }
    return {
      side: s.side,
      color: s.color.slice(0, 32),
      width: Number(s.width.toFixed(2)),
      opacity: Number(s.opacity.toFixed(2)),
      pts,
    };
  });
}

export function decompressStrokesFromStorage(
  stored: StoredStroke[] | undefined,
  pageNumber = 1,
): HandwritingStroke[] {
  if (!Array.isArray(stored)) return [];
  return stored.map((s, idx) => {
    const points: HandwritingPoint[] = [];
    const arr = Array.isArray(s.pts) ? s.pts : [];
    for (let i = 0; i + 2 < arr.length; i += 3) {
      points.push({
        x: arr[i] / 1000,
        y: arr[i + 1] / 1000,
        p: arr[i + 2] / 100,
        t: i * 4,
      });
    }
    return {
      id: `stored_${idx}`,
      pageNumber,
      side: s.side === 'left' ? 'left' : 'right',
      color:
        !s.color || s.color === '#120e0b' || s.color === '#101814'
          ? '#000000'
          : s.color,
      width: s.width && s.width >= 5 ? s.width : 6.2,
      opacity: s.opacity || 1.0,
      points,
      createdAt: idx,
    };
  });
}

function normalizeInkHex(hex: string | undefined, fallback: string): string {
  if (!hex || hex === '#120e0b' || hex === '#101814') return fallback;
  return hex;
}

export function mergeSettingsWithDefaults(partial?: Partial<DiarySettings> | null): DiarySettings {
  if (!partial) return structuredClone(DEFAULT_SETTINGS);
  const mergedTypography = { ...DEFAULT_SETTINGS.typography, ...(partial.typography ?? {}) };
  mergedTypography.userInkColor = normalizeInkHex(
    partial.typography?.userInkColor,
    DEFAULT_SETTINGS.typography.userInkColor,
  );
  mergedTypography.tomInkColor = normalizeInkHex(
    partial.typography?.tomInkColor,
    DEFAULT_SETTINGS.typography.tomInkColor,
  );
  if (partial.typography?.userFontSize === 22 || partial.typography?.userFontSize === 24) {
    mergedTypography.userFontSize = 28;
  }
  if (partial.typography?.tomFontSize === 22 || partial.typography?.tomFontSize === 24) {
    mergedTypography.tomFontSize = 28;
  }

  const mergedPen = { ...DEFAULT_SETTINGS.writingPen, ...(partial.writingPen ?? {}) };
  mergedPen.inkColor = normalizeInkHex(
    partial.writingPen?.inkColor,
    DEFAULT_SETTINGS.writingPen.inkColor,
  );
  if (partial.writingPen?.inkOpacity === 0.98) mergedPen.inkOpacity = 1.0;
  if (partial.writingPen?.strokeWidth === 4.0 || partial.writingPen?.strokeWidth === 4.4) {
    mergedPen.strokeWidth = 6.2;
  }

  return {
    diaryAppearance: { ...DEFAULT_SETTINGS.diaryAppearance, ...(partial.diaryAppearance ?? {}) },
    environment: { ...DEFAULT_SETTINGS.environment, ...(partial.environment ?? {}) },
    typography: mergedTypography,
    writingPen: mergedPen,
    personality: { ...DEFAULT_SETTINGS.personality, ...(partial.personality ?? {}) },
    sound: { ...DEFAULT_SETTINGS.sound, ...(partial.sound ?? {}) },
    hogwartsHouse: partial.hogwartsHouse ?? DEFAULT_SETTINGS.hogwartsHouse,
    wandWood: partial.wandWood ?? DEFAULT_SETTINGS.wandWood,
    wandCore: partial.wandCore ?? DEFAULT_SETTINGS.wandCore,
    wandLength: partial.wandLength ?? DEFAULT_SETTINGS.wandLength,
    wandPerk: partial.wandPerk ?? DEFAULT_SETTINGS.wandPerk,
  };
}

// ==========================================
// GUEST SESSION STORAGE (Temporary Browser Session)
// ==========================================
export const guestStorage = {
  loadEntries(): DiaryEntry[] {
    try {
      const raw = sessionStorage.getItem(GUEST_ENTRIES_KEY);
      return raw ? (JSON.parse(raw) as DiaryEntry[]) : [];
    } catch {
      return [];
    }
  },
  saveEntries(entries: DiaryEntry[]) {
    try {
      sessionStorage.setItem(GUEST_ENTRIES_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors in guest session
    }
  },
  loadMemories(): DiaryMemory[] {
    try {
      const raw = sessionStorage.getItem(GUEST_MEMORIES_KEY);
      return raw ? (JSON.parse(raw) as DiaryMemory[]) : [];
    } catch {
      return [];
    }
  },
  saveMemories(memories: DiaryMemory[]) {
    try {
      sessionStorage.setItem(GUEST_MEMORIES_KEY, JSON.stringify(memories));
    } catch {
      // Ignore
    }
  },
  loadSummaries(): ConversationSummary[] {
    try {
      const raw = sessionStorage.getItem(GUEST_SUMMARIES_KEY);
      return raw ? (JSON.parse(raw) as ConversationSummary[]) : [];
    } catch {
      return [];
    }
  },
  saveSummaries(summaries: ConversationSummary[]) {
    try {
      sessionStorage.setItem(GUEST_SUMMARIES_KEY, JSON.stringify(summaries));
    } catch {
      // Ignore
    }
  },
  loadSettings(): DiarySettings {
    try {
      const raw = sessionStorage.getItem(GUEST_SETTINGS_KEY);
      return raw ? mergeSettingsWithDefaults(JSON.parse(raw)) : structuredClone(DEFAULT_SETTINGS);
    } catch {
      return structuredClone(DEFAULT_SETTINGS);
    }
  },
  saveSettings(settings: DiarySettings) {
    try {
      sessionStorage.setItem(GUEST_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  },
  clearAll() {
    try {
      sessionStorage.removeItem(GUEST_ENTRIES_KEY);
      sessionStorage.removeItem(GUEST_MEMORIES_KEY);
      sessionStorage.removeItem(GUEST_SUMMARIES_KEY);
      sessionStorage.removeItem(GUEST_SETTINGS_KEY);
    } catch {
      // Ignore
    }
  },
};

// ==========================================
// FIRESTORE PERSISTENT STORAGE (Authenticated Users)
// ==========================================
export async function ensureUserProfile(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName ?? 'Diary Keeper').slice(0, 120),
        email: (user.email ?? '').slice(0, 200),
        photoURL: (user.photoURL ?? '').slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (user.displayName ?? 'Diary Keeper').slice(0, 120),
        email: (user.email ?? '').slice(0, 200),
        photoURL: (user.photoURL ?? '').slice(0, 500),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserSettings(userId: string): Promise<DiarySettings> {
  const path = `users/${userId}/settings/preferences`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'settings', 'preferences'));
    if (!snap.exists()) return structuredClone(DEFAULT_SETTINGS);
    return mergeSettingsWithDefaults(snap.data() as Partial<DiarySettings>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserSettings(userId: string, settings: DiarySettings): Promise<void> {
  const path = `users/${userId}/settings/preferences`;
  const ref = doc(db, 'users', userId, 'settings', 'preferences');
  try {
    const existing = await getDoc(ref);
    const payload = {
      ownerId: userId,
      diaryAppearance: settings.diaryAppearance,
      environment: settings.environment,
      typography: settings.typography,
      writingPen: settings.writingPen,
      personality: settings.personality,
      sound: settings.sound,
      hogwartsHouse: String(settings.hogwartsHouse || 'Unsorted').slice(0, 32),
      wandWood: String(settings.wandWood || 'Yew').slice(0, 40),
      wandCore: String(settings.wandCore || 'Phoenix Feather').slice(0, 40),
      wandLength: String(settings.wandLength || '12 inches').slice(0, 32),
      wandPerk: String(settings.wandPerk || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (!existing.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserEntries(userId: string): Promise<DiaryEntry[]> {
  const path = `users/${userId}/entries`;
  try {
    const q = query(
      collection(db, 'users', userId, 'entries'),
      where('ownerId', '==', userId),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: data.id,
          ownerId: data.ownerId,
          author: data.author,
          content: data.content,
          pageNumber: data.pageNumber,
          spreadIndex: data.spreadIndex,
          inkColor: data.inkColor,
          fontFamily: data.fontFamily,
          wordCount: data.wordCount,
          displayTimestamp: data.displayTimestamp,
          embedding: Array.isArray(data.embedding) ? data.embedding : undefined,
          strokes: Array.isArray(data.strokes) ? (data.strokes as StoredStroke[]) : undefined,
        } as DiaryEntry;
      })
      .sort((a, b) => a.displayTimestamp - b.displayTimestamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveEntryToFirestore(userId: string, entry: DiaryEntry): Promise<void> {
  const id = sanitizeId(entry.id);
  const path = `users/${userId}/entries/${id}`;
  const ref = doc(db, 'users', userId, 'entries', id);
  const content = entry.content.slice(0, 20000);
  const embedding = Array.isArray(entry.embedding) ? entry.embedding.slice(0, 256) : undefined;
  const strokes = Array.isArray(entry.strokes) ? entry.strokes.slice(0, 380) : undefined;

  const basePayload: Record<string, unknown> = {
    id,
    ownerId: userId,
    author: entry.author,
    content,
    pageNumber: Math.max(1, Math.min(9999, Math.round(entry.pageNumber))),
    spreadIndex: Math.max(0, Math.min(5000, Math.round(entry.spreadIndex))),
    inkColor: entry.inkColor.slice(0, 32),
    fontFamily: entry.fontFamily.slice(0, 64),
    wordCount: Math.max(0, Math.min(10000, Math.round(entry.wordCount))),
    displayTimestamp: Math.max(0, entry.displayTimestamp),
    updatedAt: serverTimestamp(),
  };
  if (embedding) {
    basePayload.embedding = embedding;
  }
  if (strokes && strokes.length > 0) {
    basePayload.strokes = strokes;
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, basePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEntryFromFirestore(userId: string, entryId: string): Promise<void> {
  const id = sanitizeId(entryId);
  const path = `users/${userId}/entries/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'entries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserMemories(userId: string): Promise<DiaryMemory[]> {
  const path = `users/${userId}/memories`;
  try {
    const q = query(
      collection(db, 'users', userId, 'memories'),
      where('ownerId', '==', userId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        category: data.category,
        content: data.content,
        importance: data.importance,
        sourceEntryId: data.sourceEntryId ?? '',
        embedding: Array.isArray(data.embedding) ? data.embedding : undefined,
      } as DiaryMemory;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMemoryToFirestore(userId: string, memory: DiaryMemory): Promise<void> {
  const id = sanitizeId(memory.id);
  const path = `users/${userId}/memories/${id}`;
  const ref = doc(db, 'users', userId, 'memories', id);
  const embedding = Array.isArray(memory.embedding) ? memory.embedding.slice(0, 256) : undefined;
  const payload: Record<string, unknown> = {
    id,
    ownerId: userId,
    category: memory.category,
    content: memory.content.slice(0, 1000),
    importance: Math.max(1, Math.min(10, memory.importance)),
    sourceEntryId: sanitizeId(memory.sourceEntryId || 'manual'),
    updatedAt: serverTimestamp(),
  };
  if (embedding) {
    payload.embedding = embedding;
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        category: payload.category,
        content: payload.content,
        importance: payload.importance,
        ...(embedding ? { embedding } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMemoryFromFirestore(userId: string, memoryId: string): Promise<void> {
  const id = sanitizeId(memoryId);
  const path = `users/${userId}/memories/${id}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'memories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllMemoriesInFirestore(userId: string, memoryIds: string[]): Promise<void> {
  const path = `users/${userId}/memories`;
  try {
    const batch = writeBatch(db);
    memoryIds.forEach((mId) => {
      batch.delete(doc(db, 'users', userId, 'memories', sanitizeId(mId)));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserSummaries(userId: string): Promise<ConversationSummary[]> {
  const path = `users/${userId}/summaries`;
  try {
    const q = query(
      collection(db, 'users', userId, 'summaries'),
      where('ownerId', '==', userId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: data.id,
        ownerId: data.ownerId,
        summary: data.summary,
        entryCount: data.entryCount,
        topics: Array.isArray(data.topics) ? data.topics : [],
      } as ConversationSummary;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSummaryToFirestore(
  userId: string,
  summary: ConversationSummary,
): Promise<void> {
  const id = sanitizeId(summary.id);
  const path = `users/${userId}/summaries/${id}`;
  const ref = doc(db, 'users', userId, 'summaries', id);
  const payload = {
    id,
    ownerId: userId,
    summary: summary.summary.slice(0, 4000),
    entryCount: Math.max(1, Math.min(10000, Math.round(summary.entryCount))),
    topics: summary.topics.slice(0, 12).map((t) => t.slice(0, 80)),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importGuestDiaryToFirestore(
  userId: string,
  entries: DiaryEntry[],
  memories: DiaryMemory[],
  summaries: ConversationSummary[],
  settings: DiarySettings,
): Promise<void> {
  await ensureUserProfile();
  await saveUserSettings(userId, settings);

  for (const entry of entries) {
    await saveEntryToFirestore(userId, { ...entry, ownerId: userId });
  }
  for (const mem of memories) {
    await saveMemoryToFirestore(userId, { ...mem, ownerId: userId });
  }
  for (const sum of summaries) {
    await saveSummaryToFirestore(userId, { ...sum, ownerId: userId });
  }
}
