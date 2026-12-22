"use client";

// Last-resort error screen: shown when the whole app fails to render. Reports the error to Sentry.
import * as Sentry from "@sentry/nextjs";
import NextError from "next/error";
import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        {/* The App Router gives no status code here, so 0 shows Next's generic error message. */}
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
