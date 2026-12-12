import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@tongdontv/services/core": path.resolve(
        import.meta.dirname,
        "../../services/core/index.ts",
      ),
      "@tongdontv/services/content": path.resolve(
        import.meta.dirname,
        "../../services/content/index.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
  },
});
