import { PROTOCOL_VERSION, COMPONENT_TYPES } from "@unform-ai/core";
import { registry } from "@/src/engine/orchestrator";
import { errorResponse, getRuntime } from "@/src/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public description of registered actions and the component protocol. */
export async function GET() {
  try {
    const rt = await getRuntime();
    return Response.json({
      protocolVersion: PROTOCOL_VERSION,
      componentTypes: COMPONENT_TYPES,
      capabilities: rt.capabilities,
      actions: registry.list(),
      endpoints: [
        { method: "POST", path: "/api/session", description: "Create or resume an anonymous session; returns sessionToken + snapshot" },
        { method: "GET", path: "/api/session", description: "Current session snapshot" },
        { method: "DELETE", path: "/api/session", description: "Delete session, turns and simulated orders" },
        { method: "POST", path: "/api/turn", description: "{sessionId, turnId, expectedRevision, transcript, locale}" },
        { method: "POST", path: "/api/action", description: "{sessionId, turnId, expectedRevision, action, input, locale}" },
        { method: "POST", path: "/api/tts", description: "{text, locale} -> audio/mpeg (Sarvam Bulbul) or 503" },
        { method: "GET", path: "/api/health", description: "Status and configured providers" },
        { method: "GET", path: "/api/products", description: "Demo catalog (conventional storefront)" },
      ],
    });
  } catch (err) {
    return errorResponse(err);
  }
}
