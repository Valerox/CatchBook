import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Tests run against a real SQLite file rather than mocks. Because SQLite is just
 * a file, the "integration" tier needs no external service — it exercises the
 * actual Prisma queries, which is exactly where the record logic lives.
 */
const TEST_DB = "file:./tests/.tmp/test.db";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  test: {
    environment: "node",
    globalSetup: ["./tests/global-setup.ts"],
    // One worker at a time: the tiers share a single SQLite file, and serialising
    // avoids writer contention without any locking ceremony in the tests.
    fileParallelism: false,
    env: {
      DATABASE_URL: TEST_DB,
      UPLOAD_DIR: "./tests/.tmp/uploads",
      SESSION_COOKIE_NAME: "catchbook_session",
      NODE_ENV: "test",
    },
    include: ["tests/**/*.test.ts"],
  },
});
