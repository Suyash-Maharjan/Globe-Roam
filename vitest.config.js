import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["server/tests/**/*.test.js"],
    env: { NODE_ENV: "test" },
    fileParallelism: false, // tests share one database
    testTimeout: 20000,
  },
});
