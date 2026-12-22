// Starts Sentry on the server (Node.js and edge) and reports errors from pages, API routes and middleware.
import * as Sentry from "@sentry/nextjs";
import { SENTRY_BASE } from "@/lib/sentry";

export function register() {
  Sentry.init(SENTRY_BASE);
}

export const onRequestError = Sentry.captureRequestError;
