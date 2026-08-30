import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { env } from "@/lib/env";

/**
 * Photo storage.
 *
 * The application only ever talks to this interface, so replacing local disk with
 * object storage later means adding one implementation and changing the factory
 * below — no call site has to know where bytes live.
 *
 * Keys are relative POSIX paths such as `2026/08/clx123.webp`.
 */
export interface PhotoStorage {
  save(key: string, data: Buffer): Promise<void>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  /** Byte size and a stream, for serving the file over HTTP. */
  open(key: string): Promise<{ size: number; stream: ReadableStream<Uint8Array> }>;
}

/**
 * Rejects anything that could escape the storage root: absolute paths, drive
 * letters, `..` segments, backslashes and NUL bytes. Keys come from the database,
 * but this is the last line of defence for the public download route, where the
 * key is part of the URL.
 */
export function assertSafeKey(key: string): string {
  if (
    key.length === 0 ||
    key.length > 200 ||
    key.includes("\0") ||
    key.includes("\\") ||
    key.startsWith("/") ||
    /^[a-zA-Z]:/.test(key) ||
    key.split("/").some((segment) => segment === "" || segment === "." || segment === "..")
  ) {
    throw new Error("Unsafe storage key");
  }
  return key;
}

class LocalPhotoStorage implements PhotoStorage {
  constructor(private readonly root: string) {}

  private resolve(key: string): string {
    const full = path.resolve(this.root, assertSafeKey(key));
    // Defence in depth: even if the key check were bypassed, refuse to touch
    // anything outside the configured upload directory.
    const rootWithSep = this.root.endsWith(path.sep) ? this.root : this.root + path.sep;
    if (!full.startsWith(rootWithSep)) {
      throw new Error("Unsafe storage key");
    }
    return full;
  }

  async save(key: string, data: Buffer): Promise<void> {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
  }

  async delete(key: string): Promise<void> {
    // `force` keeps deletion idempotent: a missing file is already the goal.
    await rm(this.resolve(key), { force: true });
  }

  async exists(key: string): Promise<boolean> {
    try {
      await stat(this.resolve(key));
      return true;
    } catch {
      return false;
    }
  }

  async open(key: string): Promise<{ size: number; stream: ReadableStream<Uint8Array> }> {
    const full = this.resolve(key);
    const info = await stat(full);
    const nodeStream = createReadStream(full);
    return {
      size: info.size,
      stream: Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
    };
  }
}

let cached: PhotoStorage | undefined;

/** The configured storage backend. Local disk today; the seam for anything else. */
export function getPhotoStorage(): PhotoStorage {
  if (!cached) {
    cached = new LocalPhotoStorage(path.resolve(process.cwd(), env.uploadDir));
  }
  return cached;
}
