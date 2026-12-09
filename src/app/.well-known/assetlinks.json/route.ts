// Digital Asset Links: tells Android that the Abondhu app (android/) belongs to this site, so it opens
// abondhu.com full screen without Chrome's address bar, and abondhu.com links open in the app.
// The fingerprint is the app's signing key. If the app goes on Google Play with Play App Signing,
// add the "App signing key" SHA-256 from Play Console here as a second fingerprint.
const ANDROID_APP = {
  namespace: "android_app",
  package_name: "com.abondhu.app",
  sha256_cert_fingerprints: ["0D:A2:78:DE:3F:3B:32:C4:E7:2D:D8:B5:91:89:1E:46:8D:66:57:53:1D:00:16:8E:04:25:B1:10:0B:CC:B9:80"],
};

export const dynamic = "force-static";

export function GET() {
  return Response.json([{ relation: ["delegate_permission/common.handle_all_urls"], target: ANDROID_APP }]);
}
