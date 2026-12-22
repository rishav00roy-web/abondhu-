// Shared Sentry settings for the browser, the server and the edge runtime.
// The DSN is public by design (it only lets the site send error reports), so it can ship in the page.
// NEXT_PUBLIC_SENTRY_DSN can point reports at another project; an empty value turns Sentry off.
export const SENTRY_DSN =
  process.env.NEXT_PUBLIC_SENTRY_DSN ??
  "https://cd79a4dad2b6e7c10be1473f7f47c629@o4512644873060352.ingest.de.sentry.io/4512644991418448";

const isDev = process.env.NODE_ENV === "development";

export const SENTRY_BASE = {
  dsn: SENTRY_DSN,
  enabled: Boolean(SENTRY_DSN),
  environment: isDev ? "development" : "production",
  // Every trace while testing locally, 1 in 10 on the live site.
  tracesSampleRate: isDev ? 1.0 : 0.1,
  enableLogs: true,
  // Customers and dealers share phone numbers, addresses and Aadhaar photos with us.
  // Send only what is needed to find a bug: no user details, cookies, request bodies,
  // database values, chat text or local variables.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpBodies: [],
    databaseQueryData: false,
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    stackFrameVariables: false,
  },
};
