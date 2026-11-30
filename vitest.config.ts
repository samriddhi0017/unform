import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@unform-ai/core": path.resolve(__dirname, "packages/unform-core/src/index.ts"),
      "@unform-ai/react": path.resolve(__dirname, "packages/unform-react/src/index.ts"),
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts", "packages/*/test/**/*.test.ts?(x)"],
    environment: "node",
    testTimeout: 20000,
  },
});
