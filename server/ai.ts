import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.warn(
    '[SHE RISE AI] GEMINI_API_KEY is not set. Configure it in Settings > Secrets for live AI, speech, search, and PDF endpoints.'
  );
}

// Primary Gemini client (text, multimodal PDF OCR, Search & Maps grounding).
export const ai = new GoogleGenAI({
  apiKey: apiKey || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta audio client required for gemini-3.5-transcribe and gemini-3.8-flash-lite-tts.
export const audioAi = new GoogleGenAI({
  apiKey: apiKey || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export function assertApiKey(): void {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY is missing on the server.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }
}

export function extractCitedSources(steps: unknown[] | undefined): Array<{ url: string; title: string }> {
  const seen = new Set<string>();
  const out: Array<{ url: string; title: string }> = [];
  if (!Array.isArray(steps)) return out;

  for (const rawStep of steps) {
    const step = rawStep as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string; name?: string }>;
      }>;
    };
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block?.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann?.type === 'url_citation' && ann.url && isSafeHttpUrl(ann.url) && !seen.has(ann.url)) {
              seen.add(ann.url);
              out.push({
                url: ann.url,
                title: (ann.title || ann.name || new URL(ann.url).hostname).slice(0, 140),
              });
            }
          }
        }
      }
    }
  }
  return out;
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
