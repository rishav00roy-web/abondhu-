"use client";

import { ClipboardList, Home, IndianRupee, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { activeTab, barHidden, TABS, type TabLabel } from "@/lib/app-tabs";
import { cn } from "@/lib/utils";

const ICONS: Record<TabLabel, LucideIcon> = { Home, Rates: IndianRupee, "My pickups": ClipboardList, Account: UserRound };

/**
 * App-style tab bar for phones (and the Android app). Desktop keeps the top menu.
 * globals.css lifts the page bottom, the chat button and the cookie note clear of it while it shows.
 */
export function BottomBar() {
  const path = usePathname();
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => setHash(location.hash);
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [path]);

  if (barHidden(path)) return null;
  const on = activeTab(path, hash);

  return (
    <nav
      id="bottom-bar"
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-navy/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-md">
        {TABS.map(({ href, label }) => {
          const Icon = ICONS[label];
          const active = on === label;
          return (
            <li key={label} className="flex-1">
              <Link
                href={href}
                onClick={() => setHash(href.includes("#") ? "#" + href.split("#")[1] : "")}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors active:bg-sunk",
                  active ? "text-navy" : "text-faint",
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-forest text-white")}>
                  <Icon className="size-[18px]" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
