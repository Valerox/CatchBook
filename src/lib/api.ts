import { NextResponse } from "next/server";
import type { FieldErrors } from "@/lib/validation";
import { getCurrentUser, type SessionUser } from "@/server/auth/session";

/**
 * Shared shapes for the JSON API.
 *
 * Errors travel as *codes*, not sentences: the client looks each one up in the
 * active dictionary, so a German user gets a German message from the same
 * endpoint that serves an English one.
 */
export interface ApiErrorBody {
  /** A dictionary key under `errors` or `auth`, for form-level problems. */
  error?: string;
  /** Per-field validation codes. */
  fieldErrors?: FieldErrors;
}

export function apiError(
  status: number,
  body: ApiErrorBody,
): NextResponse<ApiErrorBody> {
  return NextResponse.json(body, { status });
}

export function fieldError(field: string, code: string): NextResponse<ApiErrorBody> {
  return apiError(422, { fieldErrors: { [field]: [code] } });
}

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly body: ApiErrorBody,
  ) {
    super(body.error ?? `HTTP ${status}`);
    this.name = "HttpError";
  }
}

/** Resolves the signed-in user or throws a 401 that `handle` turns into JSON. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new HttpError(401, { error: "unauthorized" });
  }
  return user;
}

/**
 * Wraps a route handler so thrown `HttpError`s become responses and anything
 * unexpected becomes a 500 without leaking internals to the client.
 */
export async function handle(
  fn: () => Promise<NextResponse<unknown>>,
): Promise<NextResponse<unknown>> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof HttpError) {
      return apiError(error.status, error.body);
    }
    console.error("Unhandled API error:", error);
    return apiError(500, { error: "genericError" });
  }
}

/** Reads a JSON body, rejecting anything that is not an object. */
export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    throw new HttpError(400, { error: "genericError" });
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new HttpError(400, { error: "genericError" });
  }
  return parsed as Record<string, unknown>;
}
