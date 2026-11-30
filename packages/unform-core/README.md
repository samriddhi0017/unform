# @unform-ai/core

Unform's component protocol (schema v1), a server-side typed action registry, and a framework-independent HTTP client.

This package is **not published to npm**. Install it from a locally packed tarball or use it as a workspace package. See [`docs/sdk.md`](../../docs/sdk.md) in the Unform repository.

```js
import { createUnformClient, parseComponents, createActionRegistry } from "@unform-ai/core";

const client = createUnformClient({ baseUrl: "http://localhost:3000" });
await client.createSession();
const turn = await client.sendTurn("Mujhe 20,000 rupaye tak ka phone chahiye");
console.log(turn.ui.map((c) => c.type), turn.actionTrace);
```

- ESM only, Node 18+ or any modern browser (uses global `fetch` unless one is injected).
- Runtime dependency: `zod` 4.
- License: MIT.
