// Digital Asset Links: tells Android that the Abondhu app (android/) belongs to this site, so it opens
// abondhu.com full screen without Chrome's address bar, and abondhu.com links open in the app.
// The fingerprint is the app's signing key. If the app goes on Google Play with Play App Signing,
// add the "App signing key" SHA-256 from Play Console here as a second fingerprint.
const ANDROID_APP = {
  namespace: "android_app",
  package_name: "com.abondhu.app",
  sha256_cert_fingerprints: ["00:09:C3:ED:39:8E:4B:B4:90:B2:E6:C3:19:49:8D:E2:5D:0A:9E:FC:29:BD:5B:D5:7C:39:2A:7B:A8:EE:32:EC"],
};

export const dynamic = "force-static";

export function GET() {
  return Response.json([{ relation: ["delegate_permission/common.handle_all_urls"], target: ANDROID_APP }]);
}
