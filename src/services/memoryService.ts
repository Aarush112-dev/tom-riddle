import {
  ConversationSummary,
  DiaryEntry,
  DiaryMemory,
  RetrievedContextItem,
} from '../types/diary';

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

function lexicalSimilarity(query: string, text: string): number {
  const stopWords = new Set([
    'the', 'and', 'for', 'that', 'with', 'this', 'have', 'from', 'what', 'when',
    'where', 'which', 'were', 'been', 'will', 'would', 'could', 'should', 'about',
    'into', 'your', 'just', 'some', 'more', 'very', 'here', 'there', 'they',
  ]);
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

  const qTokens = new Set(tokenize(query));
  if (qTokens.size === 0) return 0;
  const tTokens = tokenize(text);
  if (tTokens.length === 0) return 0;

  let matches = 0;
  for (const w of tTokens) {
    if (qTokens.has(w)) matches++;
  }
  return matches / Math.sqrt(qTokens.size * Math.max(4, tTokens.length));
}

export async function fetchEmbedding(text: string): Promise<number[]> {
  try {
    const res = await fetch('/api/diary/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { embedding?: number[] };
    return Array.isArray(data.embedding) ? data.embedding : [];
  } catch {
    return [];
  }
}

export function retrieveRelevantContext(params: {
  queryText: string;
  queryEmbedding: number[];
  allEntries: DiaryEntry[];
  allMemories: DiaryMemory[];
  allSummaries: ConversationSummary[];
  longTermMemoryEnabled: boolean;
  recentWindowCount?: number;
}): {
  recentMessages: DiaryEntry[];
  retrievedEntries: RetrievedContextItem[];
  relevantMemories: DiaryMemory[];
  relevantSummaries: ConversationSummary[];
} {
  const recentWindow = params.recentWindowCount ?? 8;
  const sorted = [...params.allEntries].sort((a, b) => a.displayTimestamp - b.displayTimestamp);
  const recentMessages = sorted.slice(-recentWindow);
  const olderEntries = sorted.slice(0, Math.max(0, sorted.length - recentWindow));

  // Layer 2: Score older diary entries via vector cosine similarity + lexical overlap
  const scoredEntries: RetrievedContextItem[] = olderEntries
    .map((entry) => {
      const vecScore =
        params.queryEmbedding.length > 0 && entry.embedding?.length
          ? cosineSimilarity(params.queryEmbedding, entry.embedding)
          : 0;
      const lexScore = lexicalSimilarity(params.queryText, entry.content);
      const combined = vecScore > 0 ? vecScore * 0.78 + lexScore * 0.22 : lexScore;
      return {
        entryId: entry.id,
        pageNumber: entry.pageNumber,
        author: entry.author,
        excerpt: entry.content,
        score: Number(combined.toFixed(3)),
        displayTimestamp: entry.displayTimestamp,
      };
    })
    .filter((item) => item.score > 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // Layer 3: Score & select relevant long-term memories
  let relevantMemories: DiaryMemory[] = [];
  if (params.longTermMemoryEnabled && params.allMemories.length > 0) {
    relevantMemories = [...params.allMemories]
      .map((mem) => {
        const vecScore =
          params.queryEmbedding.length > 0 && mem.embedding?.length
            ? cosineSimilarity(params.queryEmbedding, mem.embedding)
            : 0;
        const lexScore = lexicalSimilarity(params.queryText, mem.content);
        const importanceBoost = (mem.importance ?? 5) * 0.03;
        return {
          mem,
          score: (vecScore > 0 ? vecScore * 0.72 + lexScore * 0.28 : lexScore) + importanceBoost,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 12)
      .map((item) => item.mem);
  }

  // Layer 4: Conversation summaries
  const relevantSummaries = params.longTermMemoryEnabled
    ? params.allSummaries.slice(-4)
    : [];

  return {
    recentMessages,
    retrievedEntries: scoredEntries,
    relevantMemories,
    relevantSummaries,
  };
}
