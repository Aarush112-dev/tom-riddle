import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeExchangeForMemory,
  checkPhraseCompleteness,
  generateTextEmbedding,
  recognizeHandwritingFromImage,
  recognizeLetterFromImage,
  recognizeWordFromImage,
  streamTomResponse,
  type RespondRequestPayload,
} from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '6mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/diary/recognize-handwriting', async (req, res) => {
  const { imageBase64 } = req.body as { imageBase64?: string };
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'A handwritten page image is required.' });
    return;
  }
  try {
    const result = await recognizeHandwritingFromImage(imageBase64);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to read the ink upon the page.';
    console.error('[diary/recognize-handwriting] error:', message);
    res.status(500).json({ error: message });
  }
});

app.post('/api/diary/recognize-letter', async (req, res) => {
  const { imageBase64, previousContext } = req.body as {
    imageBase64?: string;
    previousContext?: string;
  };
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'A letter crop image is required.' });
    return;
  }
  try {
    const result = await recognizeLetterFromImage(
      imageBase64,
      typeof previousContext === 'string' ? previousContext : '',
    );
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to read letter.';
    console.error('[diary/recognize-letter] error:', message);
    res.status(503).json({ error: message });
  }
});

app.post('/api/diary/recognize-word', async (req, res) => {
  const { imageBase64, previousContext } = req.body as {
    imageBase64?: string;
    previousContext?: string;
  };
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'A word crop image is required.' });
    return;
  }
  try {
    const result = await recognizeWordFromImage(
      imageBase64,
      typeof previousContext === 'string' ? previousContext : '',
    );
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to read handwritten word.';
    console.error('[diary/recognize-word] error:', message);
    res.status(503).json({ error: message });
  }
});

app.post('/api/diary/check-phrase', async (req, res) => {
  const { text } = req.body as { text?: string };
  if (typeof text !== 'string') {
    res.status(400).json({ error: 'Text is required.' });
    return;
  }
  try {
    const isCompletePhrase = await checkPhraseCompleteness(text);
    res.json({ isCompletePhrase });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to evaluate phrase.';
    res.status(500).json({ error: message, isCompletePhrase: false });
  }
});

app.post('/api/diary/respond', async (req, res) => {
  const payload = req.body as RespondRequestPayload;
  if (!payload || typeof payload.userMessage !== 'string' || !payload.userMessage.trim()) {
    res.status(400).json({ error: 'A diary entry is required.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(': connected\n\n');

  const abortController = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const fullText = await streamTomResponse(
      payload,
      (chunk) => {
        if (!abortController.signal.aborted) {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunk })}\n\n`);
        }
      },
      abortController.signal,
    );

    if (!abortController.signal.aborted) {
      const candleFlicker =
        fullText.length > 180 ||
        /\b(secret|memory|mind|dark|shadow|careful|truth|hogwarts|riddle)\b/i.test(fullText);
      const pageTremor = /\b(remember|never|secret|listen|truth|curious)\b/i.test(fullText);

      res.write(
        `data: ${JSON.stringify({
          type: 'done',
          fullText,
          reaction: { candleFlicker, pageTremor },
        })}\n\n`,
      );
      res.end();
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The diary fell silent unexpectedly.';
    console.error('[diary/respond] error:', message);
    if (!abortController.signal.aborted) {
      res.write(`data: ${JSON.stringify({ type: 'error', error: message })}\n\n`);
      res.end();
    }
  }
});

app.post('/api/diary/embed', async (req, res) => {
  const { text } = req.body as { text?: string };
  if (!text || typeof text !== 'string') {
    res.status(400).json({ error: 'Text is required for embedding.' });
    return;
  }
  try {
    const embedding = await generateTextEmbedding(text);
    res.json({ embedding });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Embedding failed.';
    res.status(500).json({ error: message, embedding: [] });
  }
});

app.post('/api/diary/analyze-memory', async (req, res) => {
  const body = req.body as Parameters<typeof analyzeExchangeForMemory>[0];
  if (!body || !body.userMessage || !body.tomResponse) {
    res.status(400).json({ error: 'Missing exchange payload.' });
    return;
  }
  try {
    const analysis = await analyzeExchangeForMemory(body);
    res.json(analysis);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Memory analysis failed.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Tom Riddle's Diary server listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
