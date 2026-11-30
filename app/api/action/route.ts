import { clientIp, errorResponse, getRuntime, handleAction, limit } from "@/src/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Invoke a registered, UI-exposed action from a component event. */
export async function POST(req: Request) {
  try {
    limit(`action:ip:${clientIp(req)}`, 120, 60_000);
    const rt = await getRuntime();
    return Response.json(await handleAction(rt, req), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
