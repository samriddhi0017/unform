# @unform-ai/react

React bindings for Unform: `UnformProvider`, the `useUnform()` hook and `UnformSurface`, which renders Unform component schema v1 through default accessible renderers or your own component mapping.

This package is **not published to npm**. Install it from a locally packed tarball or use it as a workspace package. See [`docs/sdk.md`](../../docs/sdk.md) in the Unform repository.

```tsx
"use client";
import { UnformProvider, UnformSurface } from "@unform-ai/react";

export function Shop() {
  return (
    <UnformProvider baseUrl="">
      <UnformSurface components={{ product_card: MyProductCard }} />
    </UnformProvider>
  );
}
```

- Peer dependencies: `react` >= 18, `react-dom` >= 18. Depends on `@unform-ai/core` 0.1.0.
- Default renderers use semantic HTML with `unform-` class names and no styling framework.
- Components that fail validation render as escaped text (type name + JSON summary), never as HTML.
- License: MIT.
