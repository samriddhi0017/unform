import { clientIp, errorResponse, getRuntime, handleTurn, limit } from "@/src/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Submit one user utterance (dictated via Wispr Flow or typed). */
export async function POST(req: Request) {
  try {
    limit(`turn:ip:${clientIp(req)}`, 60, 60_000);
    const rt = await getRuntime();
    return Response.json(await handleTurn(rt, req), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
