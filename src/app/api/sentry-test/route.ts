// TEMPORARY: proves Sentry catches live errors. Remove after the test.
export const dynamic = "force-dynamic";

export function GET() {
  throw new Error(`Sentry live test error ${Date.now()}`);
}
