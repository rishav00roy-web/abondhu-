import { withSentryConfig } from "@sentry/nextjs/config";

// Stop the build when a key was pasted as the hidden dots a dashboard shows (e.g. "eyJhbGci••••").
// A failed build keeps the last working version live, instead of shipping a site where login silently breaks.
const MUST_BE_PLAIN = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "AADHAAR_KEY", "SMTP_HOST", "SMTP_USER", "SMTP_PASS"];
const broken = MUST_BE_PLAIN.filter((k) => /[^\x20-\x7E]/.test(process.env[k] ?? ""));
if (broken.length) {
  throw new Error(`These environment variables hold hidden dots or odd characters, not the real value: ${broken.join(", ")}. Paste the real values and build again.`);
}

/** @type {import("next").NextConfig} */
const nextConfig = {
  // Agents that ask for Markdown get the homepage as Markdown (src/app/index.md) instead of HTML.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }], destination: "/index.md" }],
    };
  },
  async headers() {
    return [
      {
        // Every page: never shown inside another site (stops click tricks on /admin), no file-type
        // guessing, and no full page addresses sent to other sites.
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // RFC 8288 Link header: points agents at the site summary and the Markdown homepage.
        source: "/",
        headers: [
          { key: "Link", value: '</llms.txt>; rel="describedby"; type="text/plain", </index.md>; rel="alternate"; type="text/markdown"' },
          { key: "Vary", value: "Accept" },
        ],
      },
    ];
  },
};

// Sentry: error reports from the live site. With SENTRY_AUTH_TOKEN set at build time (Hostinger env),
// the build uploads source maps so errors point at real code lines; without it the build still works.
export default withSentryConfig(nextConfig, {
  org: "atlier-systems",
  project: "abondhu-web",
  sentryUrl: "https://de.sentry.io/",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  silent: !process.env.CI,
});
