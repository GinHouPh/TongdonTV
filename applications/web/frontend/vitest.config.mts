import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@tongdontv/react-shared-models": path.resolve(
        import.meta.dirname,
        "../../../packages/react/shared_models/src/index.ts",
      ),
      "@tongdontv/react-api-client": path.resolve(
        import.meta.dirname,
        "../../../packages/react/api_client/src/index.ts",
      ),
      "@tongdontv/react-design-system": path.resolve(
        import.meta.dirname,
        "../../../packages/react/design_system/src/index.ts",
      ),
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
  },
});
