// Sends crashes to Sentry without its SDK (the sandbox can't add packages): one POST to Sentry's envelope API.
// Off unless NEXT_PUBLIC_SENTRY_DSN is set. Sends no user details, and page addresses lose ?query and #hash (login tokens).

type Frame = { function?: string; filename: string; lineno?: number; colno?: number };

export function parseDsn(dsn: string | undefined) {
  const m = /^https:\/\/([^@\s]+)@([^/\s]+)\/(\d+)$/.exec((dsn ?? "").trim());
  return m ? { key: m[1], url: `https://${m[2]}/api/${m[3]}/envelope/?sentry_key=${m[1]}&sentry_version=7`, dsn: dsn!.trim() } : null;
}

// Chrome "at fn (file:1:2)" and Firefox/Safari "fn@file:1:2"; Sentry wants the oldest call first.
export function toFrames(stack = ""): Frame[] {
  const frames: Frame[] = [];
  for (const line of stack.split("\n")) {
    const m = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line) ?? /^(.*?)@(.+?):(\d+):(\d+)$/.exec(line);
    if (m) frames.push({ function: m[1] || "?", filename: m[2], lineno: +m[3], colno: +m[4] });
  }
  return frames.reverse();
}

export const cleanUrl = (url: string) => url.split(/[?#]/)[0];

export function buildEnvelope(dsn: string, err: unknown, where: Record<string, string>, now = Date.now()) {
  const e = err instanceof Error ? err : new Error(typeof err === "string" ? err : JSON.stringify(err));
  const id = crypto.randomUUID().replace(/-/g, "");
  const frames = toFrames(e.stack);
  const event = {
    event_id: id,
    timestamp: now / 1000,
    platform: "javascript",
    level: "error",
    environment: process.env.NODE_ENV,
    tags: where,
    exception: { values: [{ type: e.name, value: e.message, ...(frames.length ? { stacktrace: { frames } } : {}) }] },
  };
  return [JSON.stringify({ event_id: id, dsn }), JSON.stringify({ type: "event" }), JSON.stringify(event)].join("\n");
}

let sent = 0;
const seen = new Set<string>();

export function reportError(err: unknown, where: Record<string, string> = {}) {
  const target = parseDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
  const msg = err instanceof Error ? err.message : String(err);
  // Ten per page load, each message once: a broken loop must not flood the free plan.
  if (!target || sent >= 10 || seen.has(msg)) return;
  sent++;
  seen.add(msg);
  fetch(target.url, { method: "POST", body: buildEnvelope(target.dsn, err, where), keepalive: true }).catch(() => {});
}
