# Unform developer SDK

The SDK has two packages, both at version 0.1.0:

| Package | Contents |
| --- | --- |
| `@unform-ai/core` | Component protocol (schema v1, Zod), `parseComponents()`, server-side `createActionRegistry()`, framework-independent `createUnformClient()`, `formatInr()` |
| `@unform-ai/react` | `UnformProvider`, `useUnform()`, `UnformSurface`, default renderers, custom component mapping |

**These packages are not published to npm.** The `@unform-ai` scope name has not been verified as ours on the registry. Install them from locally built tarballs or use them as workspace packages, as described below. Do not run `npm install @unform-ai/core` against the public registry: whatever is there is not this code.

Both packages are ESM only, need Node 18+ or a modern browser, and are MIT licensed. `@unform-ai/core` depends on `zod` 4. `@unform-ai/react` has peer dependencies `react` >= 18 and `react-dom` >= 18.

## Installation

### From tarballs

From the Unform repository root:

```sh
npm install
npm run packages:pack        # = node scripts/pack-packages.mjs
```

This builds both packages (`tsc`, then a step that adds `.js` extensions to relative imports so `dist/` loads in plain Node ESM) and writes:

```
.packs/unform-ai-core-0.1.0.tgz
.packs/unform-ai-react-0.1.0.tgz
```

In your project:

```sh
npm install /path/to/unform/.packs/unform-ai-core-0.1.0.tgz \
            /path/to/unform/.packs/unform-ai-react-0.1.0.tgz \
            react react-dom
```

`@unform-ai/react` declares a dependency on `@unform-ai/core@0.1.0`. To make sure npm satisfies it with your tarball and never looks it up on the registry, add an override to your `package.json`:

```json
{
  "dependencies": {
    "@unform-ai/core": "file:../unform/.packs/unform-ai-core-0.1.0.tgz",
    "@unform-ai/react": "file:../unform/.packs/unform-ai-react-0.1.0.tgz"
  },
  "overrides": { "@unform-ai/core": "$@unform-ai/core" }
}
```

[`examples/sdk-consumer`](../examples/sdk-consumer) is an independent npm project set up this way. It includes a Node ESM smoke test and a React server-render check:

```sh
cd examples/sdk-consumer
npm install
node smoke.mjs                                         # offline protocol checks
UNFORM_BASE_URL=http://localhost:3000 node smoke.mjs   # also creates a session and sends a turn
node render-check.mjs                                  # renderToString with a custom mapping
```

### As workspace packages

The Unform app uses the packages from source. The root `package.json` lists `"workspaces": ["packages/*"]`, and `tsconfig.json` maps the imports to source:

```json
"paths": {
  "@unform-ai/core": ["./packages/unform-core/src/index.ts"],
  "@unform-ai/react": ["./packages/unform-react/src/index.ts"]
}
```

To build `dist/` for each package separately:

```sh
npm run build --workspace packages/unform-core
npm run build --workspace packages/unform-react   # needs core built first
```

## Endpoints

The client talks to an Unform engine over JSON HTTP. `baseUrl` is the engine origin. Use `""` for same-origin requests.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/session` | Create or resume a session. Body `{ reset?: boolean, locale?: "auto" \| "en-IN" \| "hi-IN" }`. Returns a session snapshot including `sessionToken`. |
| `GET` | `/api/session` | Read the current session snapshot. |
| `DELETE` | `/api/session` | Delete the session and its stored state. |
| `POST` | `/api/turn` | Natural-language turn: `{ sessionId, turnId, expectedRevision, transcript, locale }`. |
| `POST` | `/api/action` | Direct action from a UI component: `{ sessionId, turnId, expectedRevision, action, input, locale }`. |
| `GET` | `/api/health` | Liveness check. |
| `GET` | `/api/capabilities` | Active mode (`connected` or `local`), inference, storage and TTS providers. |

Turn and action responses share one shape (`TurnResponseSchema`): `{ sessionId, turnId, revision, mode, locale, speechText, ui, actionTrace, stateSummary, pendingConfirmation, inference, replayed }`. Errors use `{ error: { code, message, retryable, currentRevision? } }` with codes such as `revision_conflict`, `rate_limited`, `unknown_action` and `action_denied`.

## Sessions and the session token

- `POST /api/session` returns an opaque `sessionId` and a signed `sessionToken`. The token is what grants access. The server does not treat a bare `sessionId` as authorization.
- The client sends the token on every request as `Authorization: Bearer <sessionToken>`. `createSession()` and `getSession()` store the token automatically. You can also pass a token you saved earlier: `createUnformClient({ baseUrl, sessionToken })`.
- Same-origin browser apps can also rely on the session cookie set by the engine. The client sends `credentials: "same-origin"` by default; change it with the `credentials` option.
- Treat the token as a secret. Do not log it, put it in URLs, or include it in traces.
- `deleteSession()` (DELETE `/api/session`) removes server state and clears the client's token, session ID and revision.

### Revisions and idempotency

Every session has a `revision` that increases with each state change. The client tracks it and sends it as `expectedRevision`. If the session changed elsewhere (another tab, a concurrent request), the server answers `409 revision_conflict` with `currentRevision`. Nothing is overwritten. Call `getSession()` to reload, then retry deliberately. `UnformProvider` does the reload for you and exposes the error.

Each turn or action carries a `turnId`. On a network failure the client retries once with the same `turnId` and `expectedRevision`. The server can then replay the stored response (`replayed: true`) instead of running the turn twice. This matters for confirming orders.

## Using the client (`@unform-ai/core`)

```ts
import { createUnformClient, UnformApiError } from "@unform-ai/core";

const client = createUnformClient({ baseUrl: "http://localhost:3000" });

const session = await client.createSession({ locale: "auto" });
console.log(session.mode, session.capabilities);

try {
  const turn = await client.sendTurn(
    "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho",
  );
  console.log(turn.speechText);
  console.log(turn.ui.map((c) => c.type));    // e.g. ["product_grid", "explanation"]
  console.log(turn.actionTrace);              // actions the server actually ran

  // Invoke an action descriptor attached to a component
  const grid = turn.ui.find((c) => c.type === "product_grid");
  const select = grid?.type === "product_grid"
    ? Object.values(grid.props.productActions)[0]?.[0]
    : undefined;
  if (select) await client.invokeAction(select.action, select.input);
} catch (err) {
  if (err instanceof UnformApiError) console.error(err.code, err.status, err.retryable);
  else throw err;
}
```

Client options: `baseUrl`, `sessionToken`, `fetch` (inject your own, e.g. for tests), `timeoutMs` (default 20000), `credentials`.

The client validates every response with Zod. A response that fails validation throws `UnformApiError` with code `invalid_response`. Inside a valid response, the client removes any `ui` component that fails schema v1 validation. To inspect raw payloads yourself, use `parseComponents(raw)`. It returns `{ ok: true, component }` or `{ ok: false, type, raw, error }` for each item.

## React (`@unform-ai/react`)

```tsx
"use client";
import { UnformProvider, UnformSurface, useUnform, type UnformComponentProps } from "@unform-ai/react";
import { formatInr } from "@unform-ai/core";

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
}
```

### `UnformProvider`

| Prop | Description |
| --- | --- |
| `client` | An existing `UnformClient`. Use this, or the next two props. |
| `baseUrl`, `sessionToken` | Used to create a client when `client` is not given. |
| `autoStart` | Create or resume a session on mount (default `true`). |
| `locale` | `"auto"`, `"en-IN"` or `"hi-IN"`. Sent with every request (default `"auto"`). |

### `useUnform()`

Returns `{ client, snapshot, lastTurn, components, speechText, busy, error, sendTurn(text), invokeAction(descriptor), reset() }`.

- `components` and `speechText` come from the latest turn, or from the session snapshot before the first turn.
- `sendTurn` and `invokeAction` create a session first if there isn't one. They resolve to the `TurnResponse`, or to `null` on failure. On failure `error` holds the `UnformApiError`.
- `invokeAction(descriptor)` sends `descriptor.action` and `descriptor.input` to `POST /api/action`. The server validates both against its registry.
- `reset()` starts a fresh session (`POST /api/session` with `reset: true`).

### `UnformSurface`

| Prop | Description |
| --- | --- |
| `components` | `Partial` map from component type to your renderer, typed per type (`UnformComponentProps<"product_grid">`, ...). Your mapping is checked before the defaults. |
| `fallback` | Renderer for components that fail validation or have an unknown type. Receives `{ type, error, raw }`. |
| `ui` | Optional raw component array to render instead of the provider's current UI. Each item is validated. |
| `className` | Extra class on the `unform-surface` container. |

Default renderers cover all eight schema v1 types (`product_grid`, `product_card`, `comparison_table`, `explanation`, `clarification`, `order_summary`, `receipt`, `error`). They use semantic HTML (sections, headings, `dl`, tables with captions and scoped headers, `role="alert"` for errors). Class names start with `unform-`, and no CSS or styling framework is included. Action buttons call `invokeAction(descriptor)` and are disabled while `busy`. Clarification suggestions call `sendTurn(suggestion)`.

Invalid or unknown components render as text: the type name, the first validation error, and a JSON summary truncated to 2000 characters. All values go through React text escaping. The SDK never uses `dangerouslySetInnerHTML`.

### Next.js App Router notes

`UnformProvider` and `UnformSurface` are client components (`"use client"`). A custom `components` map holds functions, and functions cannot be passed as props from a Server Component. Build the provider, surface and mapping inside your own `"use client"` file, as in the example above.

## Server-side actions (`createActionRegistry`)

The engine only runs actions that are registered with an input schema. The registry is framework-independent. Registration is `registry.register(definition)`, which is the `registerAction` operation in the Unform spec.

```ts
import { z } from "zod";
import { createActionRegistry } from "@unform-ai/core";

type Ctx = { sessionId: string; cart: Map<string, number> };
type Result = { summary: string };

export const registry = createActionRegistry<Ctx, Result>();

registry.register({
  name: "add_to_wishlist",                  // /^[a-z][a-z0-9_]{1,63}$/, unique
  description: "Save a demo product to the session wishlist",
  input: z.object({ productId: z.string().min(1).max(64) }),
  permission: "session_write",              // "read" | "session_write" | "order_commit"
  requiresConfirmation: false,              // true: only valid against an explicit pending confirmation
  exposedToUi: true,                        // false: UI components cannot invoke it directly
  handler: async (ctx, input) => {
    ctx.cart.set(input.productId, 1);
    return { summary: `Saved ${input.productId}` };
  },
});

// In your route handler, after checking that the session token owns ctx.sessionId:
const outcome = await registry.dispatch(body.action, body.input, ctx, { origin: "ui" });
if (!outcome.ok) {
  // outcome.code is "unknown_action" | "invalid_input" | "action_denied"
  return Response.json({ error: { code: outcome.code === "invalid_input" ? "bad_request" : outcome.code, message: outcome.message } }, { status: 400 });
}
```

`dispatch()` behaves as follows:

- It denies unknown action names without running anything (`unknown_action`).
- It denies `origin: "ui"` calls to actions with `exposedToUi: false` (`action_denied`).
- It validates input with the action's Zod schema before the handler runs (`invalid_input`, with the field path in the message).
- `registry.list()` returns public metadata: name, description, permission, flags and the input as JSON Schema. It never includes the handler, so you can serve it from a capabilities or inspector endpoint.

The registry does not check authorization or confirmation state for you. Check session ownership, and for `requiresConfirmation` actions the pending confirmation ID and revision, before you call `dispatch`.

## Verifying a build

```sh
npx vitest run packages        # core protocol, registry, client and React render tests
npm run packages:pack          # build both packages and pack tarballs into .packs/
cd examples/sdk-consumer && npm install && node smoke.mjs && node render-check.mjs
```
