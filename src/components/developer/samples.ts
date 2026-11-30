/**
 * Code samples shown in the docs. Each one uses only exported APIs of
 * @unform-ai/core and @unform-ai/react 0.1.0 (see each package's src/index.ts).
 */

export const RUN_DOCKER = `git clone <your fork of the Unform repo> unform && cd unform
docker compose up --build          # keyless: Local demo mode
open http://localhost:3000/experience
curl http://localhost:3000/api/health`;

export const RUN_NPM = `npm ci
npm run dev                        # http://localhost:3000, Local demo without keys`;

export const PACK = `# In the Unform repository. The packages are NOT published to npm.
npm run packages:pack
#   -> .packs/unform-ai-core-0.1.0.tgz
#   -> .packs/unform-ai-react-0.1.0.tgz`;

export const INSTALL = `# In your project
npm install /path/to/unform/.packs/unform-ai-core-0.1.0.tgz \\
            /path/to/unform/.packs/unform-ai-react-0.1.0.tgz \\
            react react-dom`;

export const PACKAGE_JSON = `{
  "dependencies": {
    "@unform-ai/core": "file:../unform/.packs/unform-ai-core-0.1.0.tgz",
    "@unform-ai/react": "file:../unform/.packs/unform-ai-react-0.1.0.tgz"
  },
  "overrides": { "@unform-ai/core": "$@unform-ai/core" }
}`;

export const FIRST_TURN = `import { createUnformClient } from "@unform-ai/core";

const client = createUnformClient({ baseUrl: "http://localhost:3000" });
await client.createSession({ locale: "auto" });

const turn = await client.sendTurn("Mujhe 20,000 tak ka phone chahiye, battery achhi ho");
console.log(turn.speechText);                          // reply to speak or show
console.log(turn.ui.map((c) => c.type));               // ["product_grid"]
console.log(turn.actionTrace.map((t) => t.action));    // ["search_products"]
console.log(turn.revision, turn.inference.source);     // 1 "rules"`;

export const FIRST_REACT = `"use client";
import { UnformProvider, UnformSurface, useUnform } from "@unform-ai/react";

function Ask() {
  const { sendTurn, busy, speechText } = useUnform();
  return (
    <>
      <p aria-live="polite">{speechText}</p>
      <button disabled={busy} onClick={() => void sendTurn("sirf best wala dikhao")}>Ask</button>
    </>
  );
}

export default function Shop() {
  return (
    <UnformProvider baseUrl="">
      <UnformSurface />
      <Ask />
    </UnformProvider>
  );
}`;

export const CURL = `BASE=http://localhost:3000
# 1. Create a session. The body carries sessionId + sessionToken.
curl -s -X POST $BASE/api/session -H 'content-type: application/json' \\
  -d '{"locale":"auto"}' > session.json
SID=$(node -p 'require("./session.json").sessionId')
TOKEN=$(node -p 'require("./session.json").sessionToken')

# 2. Send a turn with the bearer token.
curl -s -X POST $BASE/api/turn \\
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \\
  -d "{\\"sessionId\\":\\"$SID\\",\\"turnId\\":\\"turn-0001\\",\\"expectedRevision\\":0,\\"transcript\\":\\"phone under 20000 with good battery\\",\\"locale\\":\\"auto\\"}"`;

export const CLIENT_ERRORS = `import { createUnformClient, UnformApiError } from "@unform-ai/core";

const client = createUnformClient({ baseUrl: "http://localhost:3000", timeoutMs: 15000 });
await client.createSession();

try {
  const turn = await client.sendTurn("Budget 25,000 kar do, lekin Samsung ke phones mat dikhana");
  const grid = turn.ui.find((c) => c.type === "product_grid");
  if (grid?.type === "product_grid") {
    console.log(grid.props.presentation);   // { layout, density, emphasis }
    console.log(grid.props.changes);        // [{ kind: "changed", label: "Budget ₹20,000 → ₹25,000" }, ...]
    // Invoke an action descriptor the server attached to a product
    const select = Object.values(grid.props.productActions)[0]?.[0];
    if (select) await client.invokeAction(select.action, select.input);
  }
} catch (err) {
  if (err instanceof UnformApiError && err.code === "revision_conflict") {
    await client.getSession();              // reload, then retry deliberately
  } else if (err instanceof UnformApiError) {
    console.error(err.code, err.status, err.retryable);
  } else throw err;
}`;

export const PROVIDER = `"use client";
import type { ReactNode } from "react";
import { createUnformClient } from "@unform-ai/core";
import { UnformProvider } from "@unform-ai/react";

// Option A: the provider builds a client. "" = same origin as the page.
export function ShopProvider({ children }: { children: ReactNode }) {
  return <UnformProvider baseUrl="" locale="auto">{children}</UnformProvider>;
}

// Option B: bring your own client (custom fetch, timeout, a saved token).
const client = createUnformClient({ baseUrl: "", timeoutMs: 15000 });

export function ManualProvider({ children }: { children: ReactNode }) {
  return <UnformProvider client={client} autoStart={false}>{children}</UnformProvider>;
}`;

export const USE_UNFORM = `"use client";
import { useUnform } from "@unform-ai/react";

export function Composer() {
  const { sendTurn, busy, error, speechText, reset, lastTurn } = useUnform();
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const text = new FormData(e.currentTarget).get("q");
      if (typeof text === "string" && text.trim()) void sendTurn(text);
    }}>
      <p aria-live="polite">{speechText}</p>
      {/* Focus the field, dictate with Wispr Flow (or type), then send. */}
      <textarea name="q" aria-label="What are you looking for?" maxLength={600} />
      <button disabled={busy}>Send</button>
      <button type="button" onClick={() => void reset()}>Start over</button>
      {error ? <p role="alert">{error.message}</p> : null}
      {lastTurn ? <small>revision {lastTurn.revision} · {lastTurn.inference.source}</small> : null}
    </form>
  );
}`;

export const CUSTOM_MAP = `"use client";
import { formatInr } from "@unform-ai/core";
import { UnformSurface, type UnformComponentMap, type UnformComponentProps } from "@unform-ai/react";

function Results({ component, onAction }: UnformComponentProps<"product_grid">) {
  const { title, products, productActions, presentation } = component.props;
  const shown = presentation.layout === "spotlight" ? products.slice(0, 1) : products;
  return (
    <section data-layout={presentation.layout} data-density={presentation.density}>
      <h2>{title}</h2>
      {shown.map((p) => (
        <article key={p.id}>
          <h3>{p.brand} {p.model}</h3>
          <p>{formatInr(p.priceInr)} · {p.batteryMah} mAh</p>
          {(productActions[p.id] ?? []).map((a) => (
            <button key={a.id} onClick={() => onAction(a)}>{a.label}</button>
          ))}
        </article>
      ))}
    </section>
  );
}

const components: UnformComponentMap = { product_grid: Results };

export function Surface() {
  return <UnformSurface components={components} />;   // unmapped types use the defaults
}`;

export const FALLBACK = `"use client";
import { UnformSurface, type UnformFallbackProps } from "@unform-ai/react";

// Called for unknown types and payloads that fail schema v1 validation.
function Unsupported({ type, error }: UnformFallbackProps) {
  return <p role="note">Can't show “{type}” here ({error}).</p>;  // text only, never raw HTML
}

export function SafeSurface() {
  return <UnformSurface fallback={Unsupported} />;
}`;

export const RENDER_RECORDED = `"use client";
import { UnformProvider, UnformSurface } from "@unform-ai/react";

// Render a stored payload without creating a session (this page's gallery does this).
export function Replay({ payload }: { payload: unknown }) {
  return (
    <UnformProvider autoStart={false}>
      <UnformSurface ui={[payload]} />
    </UnformProvider>
  );
}`;

export const SERVER_REGISTER = `import { z } from "zod";
import { createActionRegistry } from "@unform-ai/core";

type Ctx = { sessionId: string; wishlist: Set<string> };
type Result = { status: "ok" | "skipped"; summary: string };

export const registry = createActionRegistry<Ctx, Result>();

registry.register({
  name: "add_to_wishlist",                    // /^[a-z][a-z0-9_]{1,63}$/, unique
  description: "Save a demo product to the session wishlist",
  input: z.object({ productId: z.string().min(1).max(64) }),
  permission: "session_write",                // "read" | "session_write" | "order_commit"
  requiresConfirmation: false,                // true: only valid against a pending confirmation
  exposedToUi: true,                          // false: origin "ui" is denied
  handler: (ctx, input) => {
    ctx.wishlist.add(input.productId);
    return { status: "ok", summary: \`saved \${input.productId}\` };
  },
});`;

export const SERVER_DISPATCH = `// app/api/action/route.ts (sketch). Authenticate FIRST: the registry does not.
export async function POST(req: Request) {
  const body = await req.json();
  const sessionId = verifySessionToken(req);              // your signed token / cookie check
  if (!sessionId) return Response.json({ error: { code: "unauthorized", message: "No session" } }, { status: 401 });
  if (sessionId !== body.sessionId) return Response.json({ error: { code: "forbidden", message: "Not your session" } }, { status: 403 });

  const ctx = { sessionId, wishlist: await loadWishlist(sessionId) };
  const outcome = await registry.dispatch(body.action, body.input, ctx, { origin: "ui" });
  if (!outcome.ok) {
    // "unknown_action" | "invalid_input" | "action_denied"
    const status = outcome.code === "action_denied" ? 403 : 400;
    const code = outcome.code === "invalid_input" ? "bad_request" : outcome.code;
    return Response.json({ error: { code, message: outcome.message } }, { status });
  }
  return Response.json(outcome.result);
}`;

export const SERVER_LIST = `// Public metadata only: name, description, permission, flags, input JSON Schema.
export function GET() {
  return Response.json({ actions: registry.list() });
}`;

export const SET_PRESENTATION_SOURCE = `// src/services/commerce/actions.ts (handler omitted)
registry.register({
  name: "set_presentation",
  description: "Change only how results/comparisons are presented: layout spotlight|grid|list, " +
    "density comfortable|simple (bigger text, fewer specs), comparison bars|table. " +
    "Does not change filters, results or draft.",
  input: z.object({
    layout: z.enum(["spotlight", "grid", "list"]).optional(),
    density: z.enum(["comfortable", "simple"]).optional(),
    comparisonLayout: z.enum(["bars", "table"]).optional(),
    announce: z.boolean().default(true),
  }),
  permission: "session_write",
  requiresConfirmation: false,
  exposedToUi: true,
  handler(ctx, input) { /* updates ctx.state.presentation, returns a trace summary */ },
});`;
