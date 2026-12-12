import {
  analyzeExchangeForMemory,
  checkPhraseCompleteness,
  generateTextEmbedding,
  recognizeHandwritingFromImage,
  recognizeLetterFromImage,
  recognizeWordFromImage,
  streamTomResponse,
  type RespondRequestPayload,
} from '../../server/geminiService.ts';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

async function parseJsonBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const routePath =
    url.pathname
      .replace(/^\/\.netlify\/functions\/api/, '')
      .replace(/^\/api/, '') || '/';

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (req.method === 'GET' && routePath === '/health') {
    return jsonResponse({ ok: true });
  }

  if (req.method === 'POST' && routePath === '/diary/recognize-handwriting') {
    const body = await parseJsonBody<{ imageBase64?: string }>(req);
    const imageBase64 = body?.imageBase64;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return jsonResponse({ error: 'A handwritten page image is required.' }, 400);
    }
    try {
      const result = await recognizeHandwritingFromImage(imageBase64);
      return jsonResponse(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read the ink upon the page.';
      console.error('[diary/recognize-handwriting] error:', message);
      return jsonResponse({ error: message }, 500);
    }
  }

  if (req.method === 'POST' && routePath === '/diary/recognize-letter') {
    const body = await parseJsonBody<{
      imageBase64?: string;
      previousContext?: string;
    }>(req);
    const imageBase64 = body?.imageBase64;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return jsonResponse({ error: 'A letter crop image is required.' }, 400);
    }
    try {
      const result = await recognizeLetterFromImage(
        imageBase64,
        typeof body.previousContext === 'string' ? body.previousContext : '',
      );
      return jsonResponse(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to read letter.';
      console.error('[diary/recognize-letter] error:', message);
      return jsonResponse({ error: message }, 503);
    }
  }

  if (req.method === 'POST' && routePath === '/diary/recognize-word') {
    const body = await parseJsonBody<{
      imageBase64?: string;
      previousContext?: string;
    }>(req);
    const imageBase64 = body?.imageBase64;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return jsonResponse({ error: 'A word crop image is required.' }, 400);
    }
    try {
      const result = await recognizeWordFromImage(
        imageBase64,
        typeof body.previousContext === 'string' ? body.previousContext : '',
      );
      return jsonResponse(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to read handwritten word.';
      console.error('[diary/recognize-word] error:', message);
      return jsonResponse({ error: message }, 503);
    }
  }

  if (req.method === 'POST' && routePath === '/diary/check-phrase') {
    const body = await parseJsonBody<{ text?: string }>(req);
    const text = body?.text;
    if (typeof text !== 'string') {
      return jsonResponse({ error: 'Text is required.' }, 400);
    }
    try {
      const isCompletePhrase = await checkPhraseCompleteness(text);
      return jsonResponse({ isCompletePhrase });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to evaluate phrase.';
      return jsonResponse({ error: message, isCompletePhrase: false }, 500);
    }
  }

  if (req.method === 'POST' && routePath === '/diary/respond') {
    const payload = await parseJsonBody<RespondRequestPayload>(req);
    if (!payload || typeof payload.userMessage !== 'string' || !payload.userMessage.trim()) {
      return jsonResponse({ error: 'A diary entry is required.' }, 400);
    }

    const encoder = new TextEncoder();
    const abortController = new AbortController();

    const onRequestAbort = () => abortController.abort();
    if (req.signal?.aborted) {
      abortController.abort();
    } else {
      req.signal?.addEventListener('abort', onRequestAbort, { once: true });
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (line: string) => {
          if (!abortController.signal.aborted) {
            controller.enqueue(encoder.encode(line));
          }
        };

        send(': connected\n\n');

        try {
          const fullText = await streamTomResponse(
            payload,
            (chunk) => {
              send(`data: ${JSON.stringify({ type: 'chunk', text: chunk })}\n\n`);
            },
            abortController.signal,
          );

          if (!abortController.signal.aborted) {
            const candleFlicker =
              fullText.length > 180 ||
              /\b(secret|memory|mind|dark|shadow|careful|truth|hogwarts|riddle)\b/i.test(
                fullText,
              );
            const pageTremor = /\b(remember|never|secret|listen|truth|curious)\b/i.test(
              fullText,
            );

            send(
              `data: ${JSON.stringify({
                type: 'done',
                fullText,
                reaction: { candleFlicker, pageTremor },
              })}\n\n`,
            );
          }
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'The diary fell silent unexpectedly.';
          console.error('[diary/respond] error:', message);
          send(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
        } finally {
          req.signal?.removeEventListener('abort', onRequestAbort);
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        }
      },
      cancel() {
        abortController.abort();
        req.signal?.removeEventListener('abort', onRequestAbort);
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  }

  if (req.method === 'POST' && routePath === '/diary/embed') {
    const body = await parseJsonBody<{ text?: string }>(req);
    const text = body?.text;
    if (!text || typeof text !== 'string') {
      return jsonResponse({ error: 'Text is required for embedding.' }, 400);
    }
    try {
      const embedding = await generateTextEmbedding(text);
      return jsonResponse({ embedding });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Embedding failed.';
      return jsonResponse({ error: message, embedding: [] }, 500);
    }
  }

  if (req.method === 'POST' && routePath === '/diary/analyze-memory') {
    const body = await parseJsonBody<Parameters<typeof analyzeExchangeForMemory>[0]>(req);
    if (!body || !body.userMessage || !body.tomResponse) {
      return jsonResponse({ error: 'Missing exchange payload.' }, 400);
    }
    try {
      const analysis = await analyzeExchangeForMemory(body);
      return jsonResponse(analysis);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Memory analysis failed.';
      return jsonResponse({ error: message }, 500);
    }
  }

  return jsonResponse({ error: 'Not found' }, 404);
}
