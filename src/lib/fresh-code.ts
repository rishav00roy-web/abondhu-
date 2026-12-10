/** How long after typing an email code a phone or email change is still allowed. */
export const FRESH_CODE_SECONDS = 10 * 60;

/**
 * True when this Supabase login token came from a one-time code typed in the last 10 minutes
 * (its `amr` claim). Only call it on a token the server has already checked with auth.getUser.
 */
export function codeIsFresh(token: string, nowMs = Date.now()): boolean {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    const amr: { method?: string; timestamp?: number }[] = Array.isArray(claims.amr) ? claims.amr : [];
    return amr.some((a) => a.method === "otp" && typeof a.timestamp === "number" && nowMs / 1000 - a.timestamp <= FRESH_CODE_SECONDS);
  } catch {
    return false;
  }
}
