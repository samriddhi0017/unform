"use client";
import { CodeBlock } from "./code-block";

const INSTALL = `# The @unform-ai packages are NOT published to npm.
# Build and pack them from the Unform repository:
npm install
npm run packages:pack
#   -> .packs/unform-ai-core-0.1.0.tgz
#   -> .packs/unform-ai-react-0.1.0.tgz

# In your project:
npm install /path/to/unform/.packs/unform-ai-core-0.1.0.tgz \\
            /path/to/unform/.packs/unform-ai-react-0.1.0.tgz \\
            react react-dom`;

const PACKAGE_JSON = `{
  "dependencies": {
    "@unform-ai/core": "file:../unform/.packs/unform-ai-core-0.1.0.tgz",
    "@unform-ai/react": "file:../unform/.packs/unform-ai-react-0.1.0.tgz"
  },
  "overrides": { "@unform-ai/core": "$@unform-ai/core" }
}`;

const CLIENT = `import { createUnformClient, UnformApiError } from "@unform-ai/core";

// baseUrl: the engine origin ("" for same-origin).
// sessionToken: optional, a token you saved from an earlier createSession().
const savedToken: string | undefined = undefined;
const client = createUnformClient({ baseUrl: "http://localhost:3000", sessionToken: savedToken });

const session = await client.createSession({ locale: "auto" });
console.log(session.mode, session.capabilities);

try {
  const turn = await client.sendTurn(
    "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho",
  );
  console.log(turn.speechText);
  console.log(turn.ui.map((c) => c.type));   // e.g. ["product_grid"]
  console.log(turn.actionTrace);             // actions the server actually ran

  // Invoke an action descriptor attached to a component
  const grid = turn.ui.find((c) => c.type === "product_grid");
  const select = grid?.type === "product_grid"
    ? Object.values(grid.props.productActions)[0]?.[0]
    : undefined;
  if (select) await client.invokeAction(select.action, select.input);
} catch (err) {
  if (err instanceof UnformApiError) console.error(err.code, err.status, err.retryable);
  else throw err;
}`;

const REACT = `"use client";
import { UnformProvider, UnformSurface, useUnform, type UnformComponentProps } from "@unform-ai/react";
import { formatInr } from "@unform-ai/core";

// Custom renderer for one component type; unmapped types use the defaults.
function MyProductCard({ component, onAction }: UnformComponentProps<"product_card">) {
  const p = component.props.product;
  return (
    <article>
      <h3>{p.brand} {p.model}</h3>
      <p>{formatInr(p.priceInr)}</p>
      {component.actions.map((a) => (
        <button key={a.id} onClick={() => onAction(a)}>{a.label}</button>
      ))}
    </article>
  );
}

function Composer() {
  const { sendTurn, busy, error, speechText, reset } = useUnform();
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const text = new FormData(e.currentTarget).get("q");
      if (typeof text === "string" && text.trim()) void sendTurn(text);
    }}>
      <p aria-live="polite">{speechText}</p>
      {/* Focus the input, activate Wispr Flow, speak, then send. */}
      <textarea name="q" aria-label="What are you looking for?" />
      <button disabled={busy}>Send</button>
      <button type="button" onClick={() => void reset()}>Start over</button>
      {error ? <p role="alert">{error.message}</p> : null}
    </form>
  );
}

export function Shop() {
  return (
    <UnformProvider baseUrl="" locale="auto">
      <UnformSurface components={{ product_card: MyProductCard }} />
      <Composer />
    </UnformProvider>
  );
}`;

const SERVER = `import { z } from "zod";
import { createActionRegistry } from "@unform-ai/core";

type Ctx = { sessionId: string; cart: Map<string, number> };
type Result = { summary: string };

export const registry = createActionRegistry<Ctx, Result>();

registry.register({
  name: "add_to_wishlist",                  // /^[a-z][a-z0-9_]{1,63}$/, unique
  description: "Save a demo product to the session wishlist",
  input: z.object({ productId: z.string().min(1).max(64) }),
  permission: "session_write",              // "read" | "session_write" | "order_commit"
  requiresConfirmation: false,
  exposedToUi: true,                        // false: UI components cannot invoke it
  handler: async (ctx, input) => {
    ctx.cart.set(input.productId, 1);
    return { summary: \`Saved \${input.productId}\` };
  },
});

// In your route handler, after checking the session token owns ctx.sessionId:
const outcome = await registry.dispatch(body.action, body.input, ctx, { origin: "ui" });
if (!outcome.ok) {
  // outcome.code: "unknown_action" | "invalid_input" | "action_denied"
  return Response.json(
    { error: { code: outcome.code === "invalid_input" ? "bad_request" : outcome.code, message: outcome.message } },
    { status: 400 },
  );
}

// registry.list() returns public metadata (no handlers) — this page renders it.`;

export function Snippets() {
  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <h3 className="font-display text-lg font-semibold">1. Install from local tarballs</h3>
          <p className="mt-1 text-sm text-ink-2">
            Or use them as workspace packages, as this app does (<code className="font-mono text-[0.9em]">tsconfig</code> paths map to{" "}
            <code className="font-mono text-[0.9em]">packages/*/src</code>).
          </p>
          <CodeBlock code={INSTALL} title="shell" className="mt-3" maxHeight={false} />
        </div>
        <div>
          <h3 className="font-display text-lg font-semibold">Keep npm off the registry</h3>
          <p className="mt-1 text-sm text-ink-2">The override makes npm satisfy the react package&apos;s core dependency with your tarball.</p>
          <CodeBlock code={PACKAGE_JSON} title="package.json" className="mt-3" maxHeight={false} />
        </div>
      </div>
      <div>
        <h3 className="font-display text-lg font-semibold">2. Framework-independent client</h3>
        <p className="mt-1 text-sm text-ink-2">
          Tokens go in the <code className="font-mono text-[0.9em]">Authorization</code> header. Same-origin apps can rely on the session cookie instead. Never log
          the token.
        </p>
        <CodeBlock code={CLIENT} title="client.ts" className="mt-3" maxHeight={false} />
      </div>
      <div>
        <h3 className="font-display text-lg font-semibold">3. React provider, surface and custom mapping</h3>
        <p className="mt-1 text-sm text-ink-2">
          Both are client components. In the App Router, build the provider and your component map inside a <code className="font-mono text-[0.9em]">&quot;use client&quot;</code>{" "}
          file.
        </p>
        <CodeBlock code={REACT} title="shop.tsx" className="mt-3" maxHeight={false} />
      </div>
      <div>
        <h3 className="font-display text-lg font-semibold">4. Register server-side actions</h3>
        <p className="mt-1 text-sm text-ink-2">
          The registry denies unknown actions and validates input before the handler runs. It does not check session ownership or confirmation state for you.
        </p>
        <CodeBlock code={SERVER} title="actions.ts" className="mt-3" maxHeight={false} />
      </div>
      <p className="text-sm text-subtle">
        Full reference: <code className="font-mono">docs/sdk.md</code> in the repository, including endpoints, sessions, revisions and idempotency.
      </p>
    </div>
  );
}
