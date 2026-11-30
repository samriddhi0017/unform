/**
 * Sarvam Bulbul text-to-speech adapter (REST, https://api.sarvam.ai/text-to-speech).
 * Model and speaker come from env (SARVAM_TTS_MODEL, SARVAM_SPEAKER); the
 * response's base64 audio is decoded server-side and returned as MP3 bytes.
 */
import { createHash } from "node:crypto";

export class TtsError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "TtsError";
  }
}

export const TTS_MAX_CHARS = 500;

const cache = new Map<string, Buffer>();
const CACHE_MAX = 64;

export async function synthesizeWithSarvam(opts: {
  apiKey: string;
  model: string;
  speaker: string | null;
  text: string;
  languageCode: "hi-IN" | "en-IN";
  timeoutMs?: number;
}): Promise<{ audio: Buffer; contentType: string; cached: boolean }> {
  const text = opts.text.slice(0, TTS_MAX_CHARS);
  const key = createHash("sha256").update(`${opts.model}|${opts.speaker}|${opts.languageCode}|${text}`).digest("hex");
  const hit = cache.get(key);
  if (hit) return { audio: hit, contentType: "audio/mpeg", cached: true };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000);
  let res: Response;
  try {
    res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": opts.apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        text,
        language_code: opts.languageCode,
        model: opts.model,
        ...(opts.speaker ? { speaker: opts.speaker } : {}),
        pace: 1.0,
        // MP3 is ~4x smaller than the default WAV for the same speech.
        output_audio_codec: "mp3",
      }),
      signal: controller.signal,
    });
  } catch (err) {
    throw new TtsError(controller.signal.aborted ? "Sarvam TTS timed out" : `Sarvam TTS unreachable: ${(err as Error).message}`, 503);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let detail = "";
    try {
      const j = (await res.json()) as { error?: { message?: string; code?: string } };
      detail = j.error?.code ? `${j.error.code}: ${j.error.message ?? ""}` : "";
    } catch {
      /* ignore */
    }
    throw new TtsError(`Sarvam TTS HTTP ${res.status} ${detail}`.trim().slice(0, 300), res.status === 429 ? 429 : 502);
  }
  const json = (await res.json()) as { audios?: string[] };
  if (!json.audios?.length) throw new TtsError("Sarvam TTS returned no audio", 502);
  const audio = Buffer.from(json.audios.join(""), "base64");
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(key, audio);
  return { audio, contentType: "audio/mpeg", cached: false };
}
