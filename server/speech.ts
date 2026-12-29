import { assertApiKey, audioAi } from './ai.ts';

/**
 * Modular Speech Provider Adapter for SHE RISE AI
 * -------------------------------------------------
 * Currently uses:
 *  - STT: `gemini-3.5-transcribe` (via `audioAi` v1beta) — handles Telugu, English, and Tenglish.
 *  - TTS: `gemini-3.8-flash-lite-tts` (via `audioAi` v1beta, female voice `Kore`, 24kHz WAV).
 *
 * To swap providers later (zero frontend changes needed):
 *  - Sarvam AI: Replace `transcribeAudio` with Sarvam Saarika STT API and `synthesizeSpeech`
 *    with Sarvam Bulbul TTS API (`target_language_code: "te-IN"`), using `process.env.SARVAM_API_KEY`.
 *  - Bhashini (Govt of India): Call ULCA pipeline API for `te` ASR and TTS.
 *  - Google Cloud Chirp / Neural2 TTS: Use `@google-cloud/text-to-speech` (`te-IN-Standard-A` / `te-IN-Chirp3-HD`).
 *  - Azure AI Speech: Call `te-IN-ShrutiNeural` REST endpoint with `process.env.AZURE_SPEECH_KEY`.
 */

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/aac',
]);

function normalizeAudioMime(rawMime: string): string {
  const base = (rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  return 'audio/webm';
}

export async function transcribeAudio(
  audioBase64: string,
  mimeType: string,
  languageHint: 'te' | 'en' = 'te'
): Promise<string> {
  assertApiKey();
  const cleanMime = normalizeAudioMime(mimeType);
  const prompt =
    languageHint === 'te'
      ? 'Transcribe this spoken audio accurately. The speaker may speak Telugu (తెలుగు), English, or mixed Tenglish (Telugu and English together). Preserve Telugu words in Telugu script (తెలుగు) and English words in English. Return ONLY the transcribed text, with no extra commentary.'
      : 'Transcribe this spoken audio accurately. The speaker may speak English, Telugu, or mixed Tenglish. Return ONLY the transcribed text, with no extra commentary.';

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: audioBase64,
        mime_type: cleanMime,
      },
      {
        type: 'text',
        text: prompt,
      },
    ],
    store: false,
  });

  return (interaction.output_text || '').trim();
}

export interface SpeechResult {
  audioBase64: string;
  mimeType: string;
  provider: string;
  voice: string;
  cached?: boolean;
}

const ttsCache = new Map<string, SpeechResult>();
const MAX_TTS_CACHE = 500;
let ttsRateLimitedUntil = 0;
let ttsCooldownLogged = false;

export function resetTtsCooldown(): void {
  ttsRateLimitedUntil = 0;
  ttsCooldownLogged = false;
}

function parseRetryMs(message: string): number {
  const h = message.match(/(\d+)\s*h/i);
  const m = message.match(/(\d+)\s*m/i);
  const s = message.match(/(\d+)\s*s/i);
  const ms =
    ((h ? Number(h[1]) * 3600 : 0) +
      (m ? Number(m[1]) * 60 : 0) +
      (s ? Number(s[1]) : 0)) *
    1000;
  return ms > 0 ? Math.min(ms, 24 * 3600 * 1000) : 15 * 60 * 1000;
}

function isRateLimitError(err: unknown): boolean {
  const e = err as { status?: number; message?: string };
  const msg = String(e?.message || '');
  return (
    e?.status === 429 ||
    msg.includes('429') ||
    msg.toLowerCase().includes('rate limit') ||
    msg.toLowerCase().includes('resource_exhausted') ||
    msg.toLowerCase().includes('quota')
  );
}

export class SpeechRateLimitError extends Error {
  status = 429;
  rateLimited = true;
  retryAfterMs: number;
  constructor(message: string, retryAfterMs: number) {
    super(message);
    this.name = 'SpeechRateLimitError';
    this.retryAfterMs = retryAfterMs;
  }
}

export async function synthesizeSpeech(
  text: string,
  language: 'te' | 'en' = 'te',
  lowData = false
): Promise<SpeechResult> {
  assertApiKey();
  const cleanText = text.replace(/[*_`#[\]()]/g, '').replace(/\s+/g, ' ').trim();
  const cacheKey = `${language}:${lowData ? '1' : '0'}:${cleanText}`;

  const cached = ttsCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  // Respect active rate-limit cooldown without making failing upstream requests
  if (Date.now() < ttsRateLimitedUntil) {
    throw new SpeechRateLimitError(
      'Primary Telugu voice daily free-tier limit reached; cooldown active.',
      ttsRateLimitedUntil - Date.now()
    );
  }

  const stylePrompt =
    language === 'te'
      ? 'Warm, gentle, patient, respectful adult Indian female Telugu voice. Speak clearly and slightly slowly like a helpful elder sister guiding someone learning for the first time.'
      : 'Warm, gentle, patient, respectful Indian female voice speaking clear simple English slowly and kindly.';

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: stylePrompt,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: language === 'te' ? 'te-IN' : 'en-IN',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('Speech synthesis returned no audio data.');
    }

    ttsCooldownLogged = false;
    const result: SpeechResult = {
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
      provider: 'gemini-3.8-flash-lite-tts',
      voice: 'Kore (te-IN female)',
    };

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const oldestKey = ttsCache.keys().next().value;
      if (oldestKey) ttsCache.delete(oldestKey);
    }
    ttsCache.set(cacheKey, result);
    return result;
  } catch (err) {
    if (isRateLimitError(err)) {
      const msg = String((err as Error)?.message || err);
      const retryMs = parseRetryMs(msg);
      ttsRateLimitedUntil = Date.now() + retryMs;
      if (!ttsCooldownLogged) {
        ttsCooldownLogged = true;
        console.warn(
          `[SHE RISE TTS] Free-tier daily limit reached for gemini-3.8-flash-lite-tts. Falling back to device speech until cooldown ends.`
        );
      }
      throw new SpeechRateLimitError(msg, retryMs);
    }
    throw err;
  }
}
