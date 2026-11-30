import { z } from "zod";
import { LocalePreferenceSchema } from "@unform-ai/core";
import { authenticate, assertSameOrigin, clearCookie, clientIp, createOrResume, errorResponse, getRuntime, HttpError, isSecureRequest, limit, readJson, sessionCookie, snapshotFor } from "@/src/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ reset: z.boolean().default(false), locale: LocalePreferenceSchema.default("auto") });

/** Create a new anonymous session, or resume the caller's existing one. */
export async function POST(req: Request) {
  try {
    limit(`session:ip:${clientIp(req)}`, 120, 60_000);
    const rt = await getRuntime();
    const { sessionId, viaCookie } = authenticate(req, rt.secret);
    assertSameOrigin(req, viaCookie);
    const body = Body.safeParse(await readJson(req));
    if (!body.success) throw new HttpError(400, "bad_request", "Invalid body");
    // Only creating a brand-new session counts against the stricter limit.
    if (!sessionId || body.data.reset) limit(`session-new:ip:${clientIp(req)}`, 40, 60_000);
    const snap = await createOrResume(rt, req, body.data);
    return Response.json(snap, { headers: { "set-cookie": sessionCookie(snap.sessionToken, isSecureRequest(req)), "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Read the caller's current session snapshot (survives refresh). */
export async function GET(req: Request) {
  try {
    limit(`session-get:ip:${clientIp(req)}`, 120, 60_000);
    const rt = await getRuntime();
    const { sessionId } = authenticate(req, rt.secret);
    if (!sessionId) throw new HttpError(401, "unauthorized", "No session");
    return Response.json(await snapshotFor(rt, sessionId, true), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}

/** Delete the caller's session, turns and simulated orders. */
export async function DELETE(req: Request) {
  try {
    const rt = await getRuntime();
    const { sessionId, viaCookie } = authenticate(req, rt.secret);
    assertSameOrigin(req, viaCookie);
    if (sessionId) await rt.repo.deleteSession(sessionId);
    return Response.json({ deleted: !!sessionId }, { headers: { "set-cookie": clearCookie(isSecureRequest(req)) } });
  } catch (err) {
    return errorResponse(err);
  }
}
