import "server-only";
import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "./auth";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function error(message: string, status: number) {
  return json({ error: message }, status);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID_RE.test(v);

/**
 * Blocks cross-site form/fetch submissions: state-changing requests must come from our own origin.
 * (The session cookie is also SameSite=Lax; this is defence in depth.)
 */
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients (curl, tests) send no Origin; they still need the cookie
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Resolves the signed-in user for an API request, or returns a 401/403 response. */
export async function requireUser(req: Request): Promise<SessionUser | NextResponse> {
  if (req.method !== "GET" && !sameOrigin(req)) return error("Cross-site request blocked.", 403);
  const user = await getSessionUser();
  if (!user) return error("You are not signed in.", 401);
  return user;
}

/** Reads a JSON body, returning {} if it is missing or malformed. */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Trims a string field; returns "" for anything that isn't a string. */
export const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
