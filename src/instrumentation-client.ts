import { cleanUrl, reportError } from "@/lib/error-report";

// Crashes in the browser that nothing else caught.
const page = () => ({ side: "browser", page: cleanUrl(location.href) });
window.addEventListener("error", (e) => reportError(e.error ?? e.message, page()));
window.addEventListener("unhandledrejection", (e) => reportError(e.reason, page()));
