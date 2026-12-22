"use client";

import { useEffect } from "react";
import { cleanUrl, reportError } from "@/lib/error-report";

// Any page that crashes while drawing ends up here. It replaces the whole layout, so plain styles only.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error, { side: "browser", page: cleanUrl(location.href), ...(error.digest ? { digest: error.digest } : {}) });
  }, [error]);

  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, padding: 24, textAlign: "center" }}>
        <main>
          <h1 style={{ fontSize: 22 }}>Something went wrong</h1>
          <p style={{ color: "#555" }}>We have been told about it. Please try again.</p>
          <button onClick={reset} style={{ marginTop: 12, padding: "10px 20px", fontSize: 16, borderRadius: 8, border: 0, background: "#0b2540", color: "#fff" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
