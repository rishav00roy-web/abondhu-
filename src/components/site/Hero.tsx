import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn, delay } from "@/lib/utils";
import { ProcessRing } from "./ProcessRing";
import { WasteToWealth } from "./WasteToWealth";
import { btn } from "./ui";
import { VendorLink } from "./VendorLink";

/*
 * Kept deliberately quiet: a headline, one line, one action, and the loop picture.
 * Everything else (steps, rates, booking) has its own section further down.
 */
export function Hero() {
  return (
    <section className="relative overflow-hidden bg-cream">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-6 pb-16 pt-28 sm:pt-32 md:px-12 lg:min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:pb-16 lg:pt-28">
        {/* entrance is CSS (.hero-rise in globals.css) so the headline shows from the first paint */}
        <div className="grid content-start justify-items-start gap-6 sm:gap-7">
          <div className="hero-rise" style={delay(0)}><WasteToWealth /></div>
          <p className="hero-rise max-w-[34ch] text-lg font-light leading-relaxed text-muted sm:text-xl" style={delay(0.08)}>
            We connect you with a verified scrap dealer near you, who buys your scrap at your door and pays on the spot.
          </p>
          <div className="hero-rise flex w-full flex-col gap-5 pt-1 sm:w-auto sm:flex-row sm:items-center sm:gap-8" style={delay(0.16)}>
            <Link href="/account" className={cn(btn.base, btn.primary)}>
              Sell your scrap <ArrowRight className="size-4" aria-hidden />
            </Link>
            <VendorLink className="relative self-center after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] border-b-2 border-gold pb-1 text-xs font-bold uppercase tracking-[0.15em] text-forest transition-colors duration-200 hover:text-navy sm:self-auto" />
          </div>
        </div>

        {/* Phones skip the ring so the "What do you want to sell?" tiles (SellTiles) sit right under the button, app style. */}
        <ProcessRing className="hidden max-w-[560px] md:block lg:max-w-[600px]" />
      </div>
    </section>
  );
}
