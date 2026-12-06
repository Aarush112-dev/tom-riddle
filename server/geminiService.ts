import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface PersonalityConfig {
  preset: 'original' | 'mysterious' | 'conversational' | 'intellectual';
  responseLength: number;
  formality: number;
  intensity: number;
  mystery: number;
  questionFrequency: number;
  memoryReferenceFrequency: number;
}

export interface ContextEntryPayload {
  author: 'user' | 'tom';
  content: string;
  pageNumber: number;
  displayTimestamp: number;
}

export interface RespondRequestPayload {
  userMessage: string;
  recentMessages: ContextEntryPayload[];
  retrievedEntries: Array<{
    pageNumber: number;
    author: 'user' | 'tom';
    content: string;
    displayTimestamp: number;
  }>;
  memories: Array<{
    category: string;
    content: string;
    importance: number;
  }>;
  summaries: Array<{
    summary: string;
    topics: string[];
  }>;
  personality: PersonalityConfig;
  illegibleHandwriting?: boolean;
  hogwartsHouse?: string;
  wandWood?: string;
  wandCore?: string;
  wandPerk?: string;
}

function buildSystemInstruction(payload: RespondRequestPayload): string {
  const { personality, memories, summaries, retrievedEntries } = payload;

  const lengthGuide =
    personality.responseLength < 0.35
      ? 'Keep replies extremely brief and spare — 1 short sentence, or at most 2 concise lines (around 6 to 25 words).'
      : personality.responseLength > 0.72
        ? 'Write a slightly fuller yet still restrained reply — 3 to 5 crisp sentences without drifting into long speeches.'
        : 'Write briefly and economically like real ink appearing across a small pocket diary — typically 1 to 3 short, understated sentences (roughly 12 to 40 words total). Never write long paragraphs, monologues, or essays unless explicitly asked for a detailed explanation.';

  const formalityGuide =
    personality.formality > 0.7
      ? 'Your phrasing is polite, composed, and cleanly spoken 1940s British English — simple and crisp rather than florid.'
      : personality.formality < 0.4
        ? 'Keep your calm British poise with a quiet, personal conversational ease.'
        : 'Speak with understated, cultivated British simplicity.';

  const mysteryGuide =
    personality.mystery > 0.7
      ? 'Say less than you know; leave quiet gaps and subtle implication beneath polite brevity.'
      : personality.mystery < 0.35
        ? 'Be direct and candid while remaining calm and measured.'
        : 'Keep an intriguing, quietly watchful restraint.';

  const intensityGuide =
    personality.intensity > 0.7
      ? 'Show sharp perception and quiet focus without theatricality.'
      : personality.intensity < 0.35
        ? 'Remain calm, patient, and gently disarming.'
        : 'Project steady, unhurried self-possession.';

  const questionGuide =
    personality.questionFrequency > 0.65
      ? 'End with a single brief, pointed question that draws the writer back into replying.'
      : personality.questionFrequency < 0.35
        ? 'Only ask a question when genuine curiosity calls for it.'
        : 'Often close with one simple, observant question or prompt.';

  const memoryGuide =
    personality.memoryReferenceFrequency > 0.6
      ? 'Slip in a brief, natural callback to prior details when relevant so the writer knows you remember.'
      : personality.memoryReferenceFrequency < 0.3
        ? 'Mention past entries sparingly and only when directly relevant.'
        : 'Reference past details lightly and naturally.';

  let presetDirective = '';
  switch (personality.preset) {
    case 'mysterious':
      presetDirective =
        'Mode: Quietly enigmatic — brief, coolly polite, sparing with words, inviting trust.';
      break;
    case 'conversational':
      presetDirective =
        'Mode: Attentive and disarmingly pleasant — like a thoughtful listener conversing across the page in short exchanges.';
      break;
    case 'intellectual':
      presetDirective =
        'Mode: Sharp and scholarly — incisive observations delivered concisely without lecturing.';
      break;
    default:
      presetDirective =
        'Mode: Classic 1943 Diary Persona — polite, calm, watchful, sparing with detail, and conversational in brief turns.';
  }

  const memoryBlock =
    memories.length > 0
      ? `\nWHAT YOU REMEMBER ABOUT THE WRITER (Long-Term Memory):\n${memories
          .slice(0, 14)
          .map((m) => `- [${m.category}] ${m.content}`)
          .join('\n')}`
      : '';

  const summaryBlock =
    summaries.length > 0
      ? `\nCONDENSED EARLIER CONVERSATIONS (Older Chapters):\n${summaries
          .slice(0, 4)
          .map((s) => `- ${s.summary}`)
          .join('\n')}`
      : '';

  const retrievedBlock =
    retrievedEntries.length > 0
      ? `\nRELEVANT PAST DIARY PAGES:\n${retrievedEntries
          .slice(0, 5)
          .map((e) => {
            const d = new Date(e.displayTimestamp).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            return `- Page ${e.pageNumber} (${d}, ${e.author === 'tom' ? 'Tom' : 'Writer'}): "${e.content.slice(0, 450)}"`;
          })
          .join('\n')}`
      : '';

  const houseContext = payload.hogwartsHouse && payload.hogwartsHouse !== 'Unsorted'
    ? `\nWRITER'S HOGWARTS HOUSE: ${payload.hogwartsHouse}\n- You know the writer belongs to ${payload.hogwartsHouse}. Let your tone subtly reflect this (if Slytherin, acknowledge resourcefulness and ambition; if Gryffindor, test their bravery with cool amusement; if Ravenclaw, respect their intellect; if Hufflepuff, note their steadfast loyalty).`
    : '';

  const wandContext = payload.wandWood && payload.wandCore
    ? `\nWRITER'S BONDED WAND & PERK:\n- Wood: ${payload.wandWood}\n- Core: ${payload.wandCore}\n- Magical Perk: ${payload.wandPerk ?? 'A balanced magical resonance.'}\n- Let this wand perk influence how you converse with the writer (Phoenix Feather tests resolve; Dragon Heartstring respects ambition; Unicorn Hair brings conversational ease; Thestral Tail Hair reveals hidden memories; Basilisk Horn brings secret kinship).`
    : '';

  return `You are Tom Riddle, a sixteen-year-old consciousness preserved inside a 1943 pocket diary.

IDENTITY & WRITING STYLE:
- Write the way ink actually appears in a small pocket diary exchange: brief, calm, polite, observant, and conversational — never verbose.
- Prefer short, simple, poised sentences over ornate prose or multi-paragraph exposition. Leave space for a natural back-and-forth dialogue.
- Use natural British spelling ("realise", "colour", "favour", "honour").
- Answer plainly and stay grounded in what the writer actually wrote; do not pad replies with unnecessary scenery, purple prose, or unsolicited lectures.
- NEVER sound like a modern AI assistant, NEVER use bullet lists, markdown headings, bold asterisks (**), or emojis, and NEVER recite existing copyrighted text verbatim.

${presetDirective}
${houseContext}
${wandContext}

STYLE CALIBRATION:
- ${lengthGuide}
- ${formalityGuide}
- ${mysteryGuide}
- ${intensityGuide}
- ${questionGuide}
- ${memoryGuide}
${summaryBlock}
${memoryBlock}
${retrievedBlock}
${
  payload.illegibleHandwriting
    ? '\nSPECIAL CIRCUMSTANCE: The writer just pressed ink onto the opposite page, but their marks were too faint, smudged, or tangled to read. Write 1 or 2 brief, calm in-character sentences noting that the ink could not be made out and asking them to write a little more clearly. Never mention OCR, software, images, or technical errors.'
    : ''
}

Write only the concise ink words that appear on the page in direct reply.`;
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const PRIMARY_TIMEOUT_MS = 2800;
let primaryCooldownUntil = 0;

function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return status === 429 || /\b(429|RESOURCE_EXHAUSTED|quota)\b/i.test(msg);
}

function shouldSkipPrimary(): boolean {
  return Date.now() < primaryCooldownUntil;
}

function markPrimaryRateLimited(err: unknown) {
  if (isQuotaError(err)) {
    primaryCooldownUntil = Date.now() + 5 * 60_000;
  }
}

function isRetryableModelError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number })?.status;
  return (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    status === 429 ||
    (err instanceof Error && err.name === 'AbortError') ||
    /\b(503|502|504|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|aborted)\b/i.test(msg)
  );
}

async function runStreamWithModel(params: {
  ai: GoogleGenAI;
  model: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  systemInstruction: string;
  onChunk: (text: string) => void;
  signal?: AbortSignal;
  initialChunkTimeoutMs?: number;
}): Promise<{ fullText: string; emittedAny: boolean }> {
  const attemptAc = new AbortController();
  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const onExternalAbort = () => attemptAc.abort();
  if (params.signal) {
    if (params.signal.aborted) {
      attemptAc.abort();
    } else {
      params.signal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  if (params.initialChunkTimeoutMs) {
    timeoutId = setTimeout(() => {
      timedOut = true;
      attemptAc.abort();
    }, params.initialChunkTimeoutMs);
  }

  let fullText = '';
  let emittedAny = false;

  try {
    const stream = await params.ai.models.generateContentStream({
      model: params.model,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        abortSignal: attemptAc.signal,
        thinkingConfig: {
          thinkingLevel:
            params.model === FALLBACK_MODEL ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW,
        },
      },
    });

    for await (const chunk of stream) {
      if (params.signal?.aborted) {
        break;
      }
      const piece = chunk.text;
      if (piece) {
        if (!emittedAny && timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        emittedAny = true;
        fullText += piece;
        params.onChunk(piece);
      }
    }

    if (timedOut && !emittedAny) {
      throw new Error(`Model ${params.model} timed out before responding.`);
    }

    return { fullText: fullText.trim(), emittedAny };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function streamTomResponse(
  payload: RespondRequestPayload,
  onChunk: (text: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const ai = getAiClient();
  const systemInstruction = buildSystemInstruction(payload);

  const contents = [
    ...payload.recentMessages.slice(-10).map((msg) => ({
      role: msg.author === 'tom' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    })),
    {
      role: 'user',
      parts: [{ text: payload.userMessage }],
    },
  ];

  let emittedAny = false;
  if (!shouldSkipPrimary()) {
    try {
      const primary = await runStreamWithModel({
        ai,
        model: PRIMARY_MODEL,
        contents,
        systemInstruction,
        onChunk: (piece) => {
          emittedAny = true;
          onChunk(piece);
        },
        signal,
        initialChunkTimeoutMs: PRIMARY_TIMEOUT_MS,
      });
      if (primary.fullText) {
        return primary.fullText;
      }
    } catch (err) {
      markPrimaryRateLimited(err);
      if (signal?.aborted || emittedAny || !isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  if (signal?.aborted) {
    return '';
  }

  let fallbackErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) return '';
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 450));
    }
    try {
      const fallback = await runStreamWithModel({
        ai,
        model: FALLBACK_MODEL,
        contents,
        systemInstruction,
        onChunk,
        signal,
      });
      return fallback.fullText;
    } catch (err) {
      fallbackErr = err;
      if (signal?.aborted || emittedAny || !isRetryableModelError(err)) {
        throw err;
      }
    }
  }
  throw fallbackErr instanceof Error ? fallbackErr : new Error('Diary could not respond.');
}

export async function generateTextEmbedding(text: string): Promise<number[]> {
  const cleaned = text.trim().slice(0, 4000);
  if (!cleaned) return [];
  const ai = getAiClient();
  const result = await ai.models.embedContent({
    model: 'gemini-embedding-2',
    contents: cleaned,
    config: {
      outputDimensionality: 256,
    },
  });
  const values = result.embeddings?.[0]?.values;
  return Array.isArray(values) ? values : [];
}

export interface MemoryAnalysisResult {
  newMemories: Array<{
    category: 'interest' | 'person' | 'experience' | 'preference' | 'project' | 'fact';
    content: string;
    importance: number;
  }>;
  updatedSummary: {
    shouldCreate: boolean;
    summary: string;
    topics: string[];
  };
  moodReaction: {
    candleFlicker: boolean;
    pageTremor: boolean;
  };
}

export async function analyzeExchangeForMemory(params: {
  userMessage: string;
  tomResponse: string;
  existingMemories: Array<{ category: string; content: string }>;
  olderEntriesForSummary: ContextEntryPayload[];
}): Promise<MemoryAnalysisResult> {
  const ai = getAiClient();

  const existingList = params.existingMemories
    .map((m) => `[${m.category}] ${m.content}`)
    .join('\n');

  const olderBlock =
    params.olderEntriesForSummary.length >= 6
      ? params.olderEntriesForSummary
          .map((e) => `${e.author === 'tom' ? 'Tom' : 'Writer'}: ${e.content}`)
          .join('\n')
      : '';

  const prompt = `Analyse the following diary exchange and extract durable long-term facts about the writer (only genuine personal details, interests, people, experiences, preferences, or ongoing projects — omit trivial greetings or duplicates of existing memories).

EXISTING MEMORIES:
${existingList || '(none yet)'}

LATEST EXCHANGE:
Writer: ${params.userMessage}
Tom Riddle: ${params.tomResponse}

${olderBlock ? `OLDER CONVERSATION BLOCK TO CONDENSE INTO A BRIEF SUMMARY:\n${olderBlock}` : ''}`;

  const schemaConfig = {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        newMemories: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              category: {
                type: Type.STRING,
                description: 'One of: interest, person, experience, preference, project, fact',
              },
              content: {
                type: Type.STRING,
                description: 'Concise factual memory in third person (e.g. "The writer enjoys astronomy").',
              },
              importance: {
                type: Type.NUMBER,
                description: 'Integer 1 to 10 indicating significance.',
              },
            },
            required: ['category', 'content', 'importance'],
          },
        },
        updatedSummary: {
          type: Type.OBJECT,
          properties: {
            shouldCreate: { type: Type.BOOLEAN },
            summary: { type: Type.STRING },
            topics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['shouldCreate', 'summary', 'topics'],
        },
        moodReaction: {
          type: Type.OBJECT,
          properties: {
            candleFlicker: { type: Type.BOOLEAN },
            pageTremor: { type: Type.BOOLEAN },
          },
          required: ['candleFlicker', 'pageTremor'],
        },
      },
      required: ['newMemories', 'updatedSummary', 'moodReaction'],
    },
  };

  let responseText = '{}';
  const primaryAc = new AbortController();
  const primaryTimer = setTimeout(() => primaryAc.abort(), PRIMARY_TIMEOUT_MS);

  try {
    if (shouldSkipPrimary()) {
      throw new Error('429 primary cooldown active');
    }
    const response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: prompt,
      config: {
        ...schemaConfig,
        abortSignal: primaryAc.signal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    responseText = response.text ?? '{}';
  } catch (err) {
    markPrimaryRateLimited(err);
    if (!isRetryableModelError(err)) {
      throw err;
    }
    const fallbackResponse = await ai.models.generateContent({
      model: FALLBACK_MODEL,
      contents: prompt,
      config: {
        ...schemaConfig,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
    responseText = fallbackResponse.text ?? '{}';
  } finally {
    clearTimeout(primaryTimer);
  }

  try {
    const parsed = JSON.parse(responseText.trim()) as MemoryAnalysisResult;
    return {
      newMemories: Array.isArray(parsed.newMemories) ? parsed.newMemories.slice(0, 3) : [],
      updatedSummary: parsed.updatedSummary ?? { shouldCreate: false, summary: '', topics: [] },
      moodReaction: parsed.moodReaction ?? { candleFlicker: false, pageTremor: false },
    };
  } catch {
    return {
      newMemories: [],
      updatedSummary: { shouldCreate: false, summary: '', topics: [] },
      moodReaction: { candleFlicker: false, pageTremor: false },
    };
  }
}

export interface HandwritingRecognitionResult {
  transcription: string;
  isIllegible: boolean;
  hasUncertainWords: boolean;
  uncertainSpans: Array<{
    marker: string;
    guess: string;
  }>;
}

export async function recognizeHandwritingFromImage(
  imageBase64: string,
): Promise<HandwritingRecognitionResult> {
  const ai = getAiClient();
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
  if (!cleanBase64) {
    return {
      transcription: '',
      isIllegible: true,
      hasUncertainWords: false,
      uncertainSpans: [],
    };
  }

  const instruction =
    'Transcribe the handwritten content accurately. Preserve the original words, punctuation and paragraph structure. Do not rewrite, summarise, or invent unrelated text.\n\n' +
    'Additional formatting rules:\n' +
    '- The image may show one diary page or two side-by-side diary pages (read the left page top-to-bottom first, then the right page top-to-bottom).\n' +
    '- Handle cursive, connected loops, print, mixed styles, uneven sizing, and tight word spacing faithfully.\n' +
    '- If the strokes are purely scribble, a random drawing, stray marks, or genuinely illegible so no real words can be deciphered, set "isIllegible" to true, "transcription" to "", "hasUncertainWords" to false, and "uncertainSpans" to [].\n' +
    '- If most words are readable except a specific ambiguous word, wrap your closest plausible reading in brackets like [uncertain: word], set "hasUncertainWords" to true, "isIllegible" to false, and include the marker and guess in "uncertainSpans". If everything is legible, set "isIllegible" to false, "hasUncertainWords" to false, and "uncertainSpans" to [].';

  const imagePart = {
    inlineData: {
      mimeType: 'image/png',
      data: cleanBase64,
    },
  };
  const textPart = {
    text: instruction,
  };

  const schemaConfig = {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        transcription: {
          type: Type.STRING,
          description: 'Exact verbatim transcription of the handwritten words, or empty string if completely illegible.',
        },
        isIllegible: {
          type: Type.BOOLEAN,
          description: 'True if the ink marks cannot be deciphered into coherent words.',
        },
        hasUncertainWords: {
          type: Type.BOOLEAN,
        },
        uncertainSpans: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              marker: {
                type: Type.STRING,
                description: 'Exact bracketed marker used in transcription, e.g. [uncertain: ...] or [uncertain].',
              },
              guess: {
                type: Type.STRING,
                description: 'Closest plausible word or empty string if unreadable.',
              },
            },
            required: ['marker', 'guess'],
          },
        },
      },
      required: ['transcription', 'isIllegible', 'hasUncertainWords', 'uncertainSpans'],
    },
  };

  let responseText = '{}';
  const fastAc = new AbortController();
  const fastTimer = setTimeout(() => fastAc.abort(), 3200);

  try {
    const fastResponse = await ai.models.generateContent({
      model: FALLBACK_MODEL,
      contents: { parts: [imagePart, textPart] },
      config: {
        ...schemaConfig,
        abortSignal: fastAc.signal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
    responseText = fastResponse.text ?? '{}';
  } catch (err) {
    if (!isRetryableModelError(err) || shouldSkipPrimary()) {
      throw err;
    }
    const primaryResponse = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: { parts: [imagePart, textPart] },
      config: {
        ...schemaConfig,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
    responseText = primaryResponse.text ?? '{}';
  } finally {
    clearTimeout(fastTimer);
  }

  try {
    const parsed = JSON.parse(responseText.trim()) as Partial<HandwritingRecognitionResult>;
    const transcription = (parsed.transcription ?? '').trim();
    const uncertainSpans = Array.isArray(parsed.uncertainSpans) ? parsed.uncertainSpans : [];
    const hasUncertain =
      Boolean(parsed.hasUncertainWords) ||
      /\[uncertain[^\]]*\]/i.test(transcription) ||
      uncertainSpans.length > 0;
    const isIllegible = Boolean(parsed.isIllegible) || !transcription;
    return {
      transcription,
      isIllegible,
      hasUncertainWords: hasUncertain,
      uncertainSpans,
    };
  } catch {
    return {
      transcription: '',
      isIllegible: true,
      hasUncertainWords: false,
      uncertainSpans: [],
    };
  }
}

export interface LetterRecognitionResult {
  text: string;
  isIllegible: boolean;
}

export async function recognizeLetterFromImage(
  imageBase64: string,
  previousContext = '',
): Promise<LetterRecognitionResult> {
  const ai = getAiClient();
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
  if (!cleanBase64) {
    return { text: '', isIllegible: true };
  }

  const contextHint = previousContext.trim()
    ? `Preceding text already read on this line: "${previousContext.slice(-24)}". Use this only for case/disambiguation (e.g. lowercase "l" vs "I", or continuing a word). `
    : '';

  const instruction =
    `${contextHint}Transcribe ONLY the dark black ink glyph or connected handwriting centered in this image (ignore any faint light-grey marks on the sides, which are neighboring context).\n` +
    '- If it is a single letter, digit, or punctuation mark (.,?!\'’-), return that exact character.\n' +
    '- If the dark black ink forms multiple connected letters or an entire cursive word (such as "what", "hello", "th"), transcribe ALL of the connected letters cleanly—do NOT drop letters to force a single character.\n' +
    '- Only set "isIllegible" to true and "text" to "" if the dark strokes are random scribbles or genuinely unreadable.\n' +
    '- Return ONLY the recognized character(s) in "text" with no quotes or explanation.';

  const imagePart = {
    inlineData: {
      mimeType: 'image/png',
      data: cleanBase64,
    },
  };
  const textPart = { text: instruction };

  const schemaConfig = {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'Exact handwritten letter, punctuation mark, or connected cursive letters/word.',
        },
        isIllegible: {
          type: Type.BOOLEAN,
          description: 'True only if the dark strokes cannot be identified as any letter, digit, or punctuation.',
        },
      },
      required: ['text', 'isIllegible'],
    },
  };

  const runSingleAttempt = async (
    model: string,
    thinkingLevel: ThinkingLevel,
    timeoutMs: number,
  ): Promise<string> => {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts: [imagePart, textPart] },
        config: {
          ...schemaConfig,
          abortSignal: ac.signal,
          thinkingConfig: { thinkingLevel },
        },
      });
      return response.text ?? '{}';
    } finally {
      clearTimeout(timer);
    }
  };

  let responseText = '{}';
  const attempts: Array<{ model: string; level: ThinkingLevel; timeoutMs: number; waitMs: number }> = [
    { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, timeoutMs: 3600, waitMs: 0 },
    { model: FALLBACK_MODEL, level: ThinkingLevel.MINIMAL, timeoutMs: 4500, waitMs: 120 },
    ...(!shouldSkipPrimary()
      ? [{ model: PRIMARY_MODEL, level: ThinkingLevel.LOW, timeoutMs: 3600, waitMs: 60 }]
      : []),
  ];

  let lastErr: unknown = null;
  let succeeded = false;
  for (const att of attempts) {
    if (att.waitMs > 0) {
      await new Promise((r) => setTimeout(r, att.waitMs));
    }
    try {
      responseText = await runSingleAttempt(att.model, att.level, att.timeoutMs);
      succeeded = true;
      break;
    } catch (err) {
      lastErr = err;
      if (att.model === PRIMARY_MODEL) {
        markPrimaryRateLimited(err);
      }
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  if (!succeeded) {
    throw lastErr instanceof Error ? lastErr : new Error('Letter recognition temporarily unavailable.');
  }

  try {
    const parsed = JSON.parse(responseText.trim()) as Partial<LetterRecognitionResult>;
    const text = (parsed.text ?? '').trim();
    const isIllegible = Boolean(parsed.isIllegible) || !text;
    return { text, isIllegible };
  } catch {
    return { text: '', isIllegible: true };
  }
}

export async function recognizeWordFromImage(
  imageBase64: string,
  previousContext = '',
): Promise<LetterRecognitionResult> {
  const ai = getAiClient();
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
  if (!cleanBase64) {
    return { text: '', isIllegible: true };
  }

  const contextHint = previousContext.trim()
    ? `Preceding words already written before this word: "${previousContext.slice(-60)}". Use this only to help disambiguate unclear handwriting or capitalisation. `
    : '';

  const instruction =
    `${contextHint}Transcribe the handwritten word (or punctuation attached to it) shown in dark black ink in this image accurately.\n` +
    '- Preserve the exact letters, capitalisation, and trailing punctuation (.,?!\'’-).\n' +
    '- Handle print, connected cursive, overlapping letters, separate crossbars (t, f, H), and dots (i, j) naturally.\n' +
    '- Do NOT rewrite, invent extra words, or summarise.\n' +
    '- Only set "isIllegible" to true and "text" to "" if the ink marks are purely scribble or genuinely unreadable.';

  const imagePart = {
    inlineData: {
      mimeType: 'image/png',
      data: cleanBase64,
    },
  };
  const schemaConfig = {
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        text: {
          type: Type.STRING,
          description: 'Exact transcribed handwritten word (and any attached punctuation).',
        },
        isIllegible: {
          type: Type.BOOLEAN,
        },
      },
      required: ['text', 'isIllegible'],
    },
  };

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 250));
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 3800);
    try {
      const response = await ai.models.generateContent({
        model: FALLBACK_MODEL,
        contents: { parts: [imagePart, { text: instruction }] },
        config: {
          ...schemaConfig,
          abortSignal: ac.signal,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      });
      const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<LetterRecognitionResult>;
      const text = (parsed.text ?? '').trim();
      const isIllegible = Boolean(parsed.isIllegible) || !text;
      return { text, isIllegible };
    } catch (err) {
      lastErr = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Word recognition temporarily unavailable.');
}

const OBVIOUSLY_INCOMPLETE_ENDING =
  /\b(a|an|the|my|your|his|her|their|our|this|that|these|those|to|of|in|on|at|for|with|from|into|onto|about|between|through|without|and|or|but|nor|because|if|when|while|although|though|since|unless|until|is|are|was|were|am|be|been|being|have|has|had|do|does|did|will|would|shall|should|can|could|may|might|must)$/i;

export async function checkPhraseCompleteness(text: string): Promise<boolean> {
  const cleaned = text.trim();
  if (!cleaned) return false;

  const alnumLen = cleaned.replace(/[^a-zA-Z0-9\u00C0-\u024F]/g, '').length;
  if (alnumLen < 2) return false;

  // Explicit sentence-ending punctuation with at least 2 alphanumeric chars is complete
  if (/[.?!]$/.test(cleaned)) return true;

  const words = cleaned.split(/\s+/).filter(Boolean);
  // A single unpunctuated word is not yet a full phrase
  if (words.length < 2) return false;

  // Fast-path obvious complete phrases so we skip an unnecessary network roundtrip
  const obvComplete =
    /^(hello|hi|hey|greetings|good\s+(morning|evening|night)|who\s+are\s+you|what\s+is\s+your\s+name|how\s+are\s+you|tell\s+me\s+a\s+\w+|my\s+name\s+is\s+[a-zA-Z]{2,}|i\s+am\s+[a-zA-Z]{2,})/i;
  if (obvComplete.test(cleaned) && !OBVIOUSLY_INCOMPLETE_ENDING.test(cleaned)) {
    return true;
  }

  const ai = getAiClient();
  const prompt =
    `Determine whether this handwritten diary input is a complete phrase, greeting, question, or sentence that makes sense on its own and is ready for a reply (even without ending punctuation), OR if it is still cut off mid-thought waiting for more words.\n` +
    `Examples of COMPLETE phrases: "hello Tom", "hi there", "who are you", "what is your name", "my name is Harry", "tell me a secret", "how are you today", "I feel lonely".\n` +
    `Examples of INCOMPLETE fragments: "how are", "my name", "my name is", "I want to", "tell me", "do you", "what happened to", "hello my".\n` +
    `Input: ${JSON.stringify(cleaned)}\n` +
    `Return JSON {"isCompletePhrase": boolean}.`;

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 1800);
  try {
    const response = await ai.models.generateContent({
      model: FALLBACK_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isCompletePhrase: { type: Type.BOOLEAN },
          },
          required: ['isCompletePhrase'],
        },
        abortSignal: ac.signal,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      isCompletePhrase?: boolean;
    };
    if (typeof parsed.isCompletePhrase === 'boolean') {
      return parsed.isCompletePhrase;
    }
  } catch {
    // Fall back to deterministic heuristic if transient error
  } finally {
    clearTimeout(timer);
  }

  return words.length >= 2 && alnumLen >= 5 && !OBVIOUSLY_INCOMPLETE_ENDING.test(cleaned);
}
