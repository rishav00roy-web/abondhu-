import { cleanUrl, reportError } from "@/lib/error-report";

// Next.js calls this for every server error: pages, API routes and server actions.
export function onRequestError(err: unknown, request: { path: string; method: string }) {
  reportError(err, { side: "server", page: cleanUrl(request.path), method: request.method });
}
