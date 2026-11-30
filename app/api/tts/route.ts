import { z } from "zod";
import { getConfig } from "@/src/server/config";
import { authenticate, clientIp, errorResponse, getRuntime, HttpError, limit, readJson } from "@/src/server/service";
import { synthesizeWithSarvam, TtsError, TTS_MAX_CHARS } from "@/src/providers/sarvam";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ text: z.string().min(1).max(TTS_MAX_CHARS), locale: z.enum(["hi-IN", "en-IN"]) });

/** Sarvam Bulbul TTS. Returns audio/mpeg (MP3), or 503 {error} when not configured. */
export async function POST(req: Request) {
  try {
    limit(`tts:ip:${clientIp(req)}`, 30, 60_000);
    const cfg = getConfig();
    if (!cfg.sarvam) throw new HttpError(503, "provider_unavailable", "Sarvam TTS is not configured on this server.");
    const rt = await getRuntime();
    const { sessionId } = authenticate(req, rt.secret);
    if (!sessionId) throw new HttpError(401, "unauthorized", "Session required for TTS");
    limit(`tts:s:${sessionId}`, 20, 60_000);
    const body = Body.safeParse(await readJson(req));
    if (!body.success) throw new HttpError(400, "bad_request", "text (1-500 chars) and locale are required");
    const out = await synthesizeWithSarvam({ apiKey: cfg.sarvam.apiKey, model: cfg.sarvam.model, speaker: cfg.sarvam.speaker, text: body.data.text, languageCode: body.data.locale });
    return new Response(new Uint8Array(out.audio), {
      headers: { "content-type": out.contentType, "cache-control": "private, max-age=600", "x-unform-tts": `sarvam;model=${cfg.sarvam.model};cached=${out.cached}` },
    });
  } catch (err) {
    if (err instanceof TtsError) {
      return errorResponse(new HttpError(err.status === 429 ? 429 : 503, err.status === 429 ? "rate_limited" : "provider_unavailable", err.message, true));
    }
    return errorResponse(err);
  }
}
