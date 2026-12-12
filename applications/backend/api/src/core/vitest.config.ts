import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@tongdontv/services/core": path.resolve(
        import.meta.dirname,
        "../../../services/core/index.ts",
      ),
      "@tongdontv/services/identity": path.resolve(
        import.meta.dirname,
        "../../../services/identity/index.ts",
      ),
      "@tongdontv/services/content": path.resolve(
        import.meta.dirname,
        "../../../services/content/index.ts",
      ),
      "@tongdontv/services/commerce": path.resolve(
        import.meta.dirname,
        "../../../services/commerce/index.ts",
      ),
      "@tongdontv/services/streaming": path.resolve(
        import.meta.dirname,
        "../../../services/streaming/index.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
