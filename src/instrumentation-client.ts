// Starts Sentry in the browser: catches errors on every page.
import * as Sentry from "@sentry/nextjs";
import { SENTRY_BASE } from "@/lib/sentry";

Sentry.init(SENTRY_BASE);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
