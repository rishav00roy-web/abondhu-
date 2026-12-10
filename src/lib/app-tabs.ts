/** Tabs of the phone bottom bar. `hash` marks a tab that points at one section of its page. */
export const TABS = [
  { href: "/", label: "Home" },
  { href: "/#rates", label: "Rates", hash: "#rates" },
  { href: "/account#pickups", label: "My pickups", hash: "#pickups" },
  { href: "/account", label: "Account" },
] as const satisfies readonly { href: string; label: string; hash?: string }[];
export type TabLabel = (typeof TABS)[number]["label"];

/** Dealer and admin screens have their own layout, so the customer bar stays off them. */
export const barHidden = (path: string) => /^\/(admin|partner|vendor|mcp)(\/|$)/.test(path);

/** Which tab is lit: its page with the matching #section, else that page's plain tab. Null on other pages. */
export function activeTab(path: string, hash: string): TabLabel | null {
  const page = TABS.filter((t) => t.href.split("#")[0] === path);
  const withHash = page.find((t) => "hash" in t && t.hash === hash);
  return (withHash ?? page.find((t) => !("hash" in t)))?.label ?? null;
}
