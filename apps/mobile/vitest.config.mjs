// @ts-check
import { defineConfig } from "vitest/config";

// Logic tests only; component tests (`*.test.tsx`) run in Jest (A-17).
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
