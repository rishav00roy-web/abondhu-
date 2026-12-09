"use client";

import Image from "next/image";
import { animate, useInView } from "framer-motion";
import { ChevronDown, Leaf } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { roundEstimate, weightParts, type Impact } from "@/lib/eco-impact";
import { useReducedSafe } from "@/lib/use-reduced";
import { cn, EASE_OUT } from "@/lib/utils";
import { Reveal, Stagger, StaggerItem } from "./motion";
import { Container } from "./ui";

const TREES_WATER_SRC = "https://archive.epa.gov/wastes/conserve/tools/localgov/web/html/index-2.html";
const CO2_SRC = "https://www.epa.gov/system/files/documents/2024-01/warm_management_practices_v16_dec.pdf";

const fmt = (n: number, decimals: number) =>
  n.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
/** One decimal for small numbers, so a first few kilos don't round away to nothing. */
const places = (n: number) => (n > 0 && n < 10 ? 1 : 0);

/** A number that counts up from 0 the first time it scrolls into view, and glides when the period changes. */
function CountUp({ value, decimals, prefix = "" }: { value: number; decimals: number; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedSafe();
  const shown = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) {
      shown.current = value;
      el.textContent = prefix + fmt(value, decimals);
      return;
    }
    if (!seen) {
      el.textContent = prefix + fmt(0, decimals); // the card is still below the fold: start from zero
      return;
    }
    const controls = animate(shown.current, value, {
      duration: 1.4,
      ease: EASE_OUT,
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = prefix + fmt(v, decimals);
      },
    });
    return () => controls.stop();
  }, [value, decimals, prefix, seen, reduce]);

  // The server writes the real number, so it reads right without JavaScript and for search engines.
  // The hidden copy keeps the final width, so nothing moves or wraps while the digits count up.
  const final = fmt(value, decimals);
  return (
    <span className="inline-grid">
      <span className="invisible col-start-1 row-start-1" aria-hidden>{prefix + final}</span>
      <span ref={ref} className="col-start-1 row-start-1 text-center" aria-hidden>{prefix + final}</span>
      <span className="sr-only">{prefix ? `about ${final}` : final}</span>
    </span>
  );
}

type Tile = { icon: string; value: number; decimals: number; unit?: string; label: string; estimate: boolean };

function tiles(t: Impact): Tile[] {
  const w = weightParts(t.kg);
  const c = weightParts(t.co2Kg);
  const trees = roundEstimate(t.trees);
  const litres = roundEstimate(t.litres);
  return [
    { icon: "bin", value: w.value, decimals: w.decimals, unit: w.unit, label: "of scrap recycled", estimate: false },
    { icon: "tree", value: trees, decimals: places(trees), label: trees >= 0.95 && trees < 1.05 ? "tree saved" : "trees saved", estimate: true },
    { icon: "drop", value: litres, decimals: places(litres), unit: "litres", label: "of water saved", estimate: true },
    { icon: "cloud", value: roundEstimate(c.value), decimals: c.decimals, unit: c.unit, label: "of CO₂ avoided", estimate: true },
  ];
}

const ALT: Record<string, string> = { bin: "Recycling bin", tree: "Tree", drop: "Water drop", cloud: "CO2 cloud" };
/** Real pixel sizes of public/eco/*.webp, so the browser saves the right space before they load. */
const SIZE: Record<string, [number, number]> = { bin: [134, 192], tree: [188, 190], drop: [181, 174], cloud: [195, 151] };

type Period = "month" | "all";

/** Community totals from finished pickups. `data` is null when the numbers couldn't be read: then nothing shows. */
export function EcoImpact({ data }: { data: { month: Impact; all: Impact } | null }) {
  // Open on this month once it has pickups; until then all time says more.
  const [period, setPeriod] = useState<Period>(data && data.month.kg > 0 ? "month" : "all");
  if (!data) return null;
  const t = data[period];
  const empty = t.kg <= 0;

  return (
    <section id="impact" aria-labelledby="impact-title" className="scroll-mt-20 bg-white pb-20 md:pb-28">
      <Container>
        <Reveal className="relative">
          <Image src="/eco/leaf.webp" alt="" width={120} height={161} aria-hidden className="pointer-events-none absolute -right-3 -top-8 w-12 -scale-x-100 select-none sm:-right-5 sm:-top-10 sm:w-16" />
          <div className="rounded-2xl border border-gold/50 bg-[#FAF7EE] p-6 shadow-soft sm:p-8 md:p-10">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
              <div className="flex items-start gap-4">
                <span className="hidden size-11 shrink-0 place-items-center rounded-full bg-[#E8F1EE] text-forest min-[375px]:grid" aria-hidden>
                  <Leaf className="size-5" strokeWidth={1.75} />
                </span>
                <div className="grid gap-1">
                  <h2 id="impact-title" className="font-serif text-[28px] font-bold leading-tight text-navy">Your eco impact</h2>
                  <p className="text-[15px] font-light text-muted">Thanks to our community, we&apos;re making a difference.</p>
                </div>
              </div>
              <label className="relative inline-flex items-center">
                <span className="sr-only">Show impact for</span>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as Period)}
                  className="h-11 appearance-none rounded-full border border-gold bg-white pl-5 pr-10 text-sm font-medium text-navy transition-colors duration-200 hover:bg-[#FBF3D9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
                >
                  <option value="month">This month</option>
                  <option value="all">All time</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 size-4 text-navy" aria-hidden />
              </label>
            </div>

            <span className="my-7 block h-px bg-gold/60 md:my-8" aria-hidden />

            <Stagger as="ul" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-0">
              {tiles(t).map((x, i) => (
                <StaggerItem
                  as="li"
                  key={x.icon}
                  className={cn(
                    "grid content-start justify-items-center gap-3 rounded-xl bg-white px-2 py-5 text-center min-[375px]:px-3 shadow-[0_1px_2px_rgb(10_37_64/0.06)] lg:rounded-none lg:bg-transparent lg:px-4 lg:py-1 lg:shadow-none",
                    i > 0 && "lg:border-l lg:border-navy/10",
                  )}
                >
                  <span className="grid size-20 place-items-center rounded-full bg-[#E8F1EE]/70 sm:size-24">
                    <Image src={`/eco/${x.icon}.webp`} alt={ALT[x.icon]} width={SIZE[x.icon][0]} height={SIZE[x.icon][1]} className="h-14 w-auto sm:h-16" />
                  </span>
                  <span className="grid gap-1">
                    <span className="flex flex-wrap items-baseline justify-center gap-x-1.5 font-serif text-[22px] font-bold leading-tight text-forest [font-variant-numeric:lining-nums_tabular-nums] min-[375px]:text-[26px] sm:text-[32px]">
                      {empty ? (
                        <span className="text-navy/30">0</span>
                      ) : (
                        <CountUp value={x.value} decimals={x.decimals} prefix={x.estimate ? "~" : ""} />
                      )}
                      {x.unit && <span className={cn("text-[0.62em] font-semibold", empty && "text-navy/30")}>{x.unit}</span>}
                    </span>
                    <span className="text-xs font-medium text-muted sm:text-[13px]">{x.label}</span>
                  </span>
                </StaggerItem>
              ))}
            </Stagger>

            <p className="mt-7 text-center text-xs font-light leading-relaxed text-faint md:mt-8">
              {empty
                ? period === "month"
                  ? "No pickups finished yet this month. The numbers grow as dealers weigh scrap."
                  : "The numbers start with the first finished pickups. Only scrap a dealer has weighed counts."
                : "Only scrap a dealer has weighed counts."}{" "}
              ~ means an estimate, from US EPA figures for{" "}
              <a href={TREES_WATER_SRC} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-navy">paper</a> and{" "}
              <a href={CO2_SRC} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-navy">CO&#8322;</a>.
            </p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
