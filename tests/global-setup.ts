import { execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const TMP = path.resolve(process.cwd(), "tests", ".tmp");
const DB_URL = "file:./tests/.tmp/test.db";

/**
 * Builds a throwaway database once per run: schema from the real migrations, so
 * the tests cannot pass against a schema the deployment would never see.
 *
 * `execSync` (rather than `execFileSync`) is deliberate — it goes through a
 * shell, which is what makes `npx` resolvable on Windows as well as POSIX.
 */
export default function setup(): void {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(path.join(TMP, "uploads"), { recursive: true });

  const env = { ...process.env, DATABASE_URL: DB_URL };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
}
