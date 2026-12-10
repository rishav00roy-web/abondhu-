import { MotionConfig } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { Nav } from "@/components/site/Nav";
import { RateList, type RateSection } from "@/components/site/RateList";
import { Footer } from "@/components/site/Sections";
import { btn, Container, Eyebrow } from "@/components/site/ui";
import { BULK_KG, RATE_LIST, rateSlug } from "@/lib/site-data";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Typical scrap rates: paper, metal, plastic, e-waste | Abondhu",
  description:
    "What scrap dealers usually pay per kilo or per piece for newspaper, cardboard, iron, copper, plastic, laptops, ACs and fridges. The dealer agrees the final rate at your door.",
  alternates: { canonical: "/rates" },
};

/** Rows for the list. A photo shows once public/scrap/<slug>.webp exists (checked at build); until then a letter tile. */
const sections: RateSection[] = RATE_LIST.map((s) => ({
  id: s.id,
  title: s.title,
  rows: s.items.map((i) => {
    const file = `/scrap/${rateSlug(i.name)}.webp`;
    return { name: i.name, price: i.price, unit: i.unit, kind: i.kind ?? s.kind, photo: existsSync(join(process.cwd(), "public", file)) ? file : null };
  }),
}));

/** Full rate list, one section per kind, with jump links. Each row has an Add button that fills in the booking. */
export default function RatesPage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main" className="bg-cream pb-16 pt-28 sm:pb-24 sm:pt-36">
        <Container>
          <div className="max-w-3xl">
            <Eyebrow>Rate list</Eyebrow>
            <h1 className="mt-4 font-serif text-4xl text-navy md:text-5xl">Typical dealer rates</h1>
            <p className="mt-5 max-w-[60ch] text-[17px] font-light leading-relaxed text-muted">
              What scrap dealers usually pay. Abondhu does not buy scrap: a verified dealer near you weighs it in front of you,
              agrees the rate at your door and pays you on the spot. Rates move with the market and the condition of the item.
            </p>
          </div>

          <nav aria-label="Kinds of scrap" className="-mx-1 mt-8 flex gap-2 overflow-x-auto px-1 py-2 [scrollbar-width:none]">
            {RATE_LIST.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full border border-navy/15 bg-white px-4 py-2 text-sm font-semibold text-navy transition-colors hover:border-navy">
                {s.title}
              </a>
            ))}
          </nav>

          <RateList sections={sections} />

          <div className="mt-10 mb-20 grid gap-5 rounded-lg bg-navy p-6 text-white sm:flex sm:items-center sm:justify-between sm:p-8">
            <p className="max-w-[50ch] text-[15px] font-light leading-relaxed text-white/85">
              Over {BULK_KG} kg from a shop, office or society? Bigger loads get a better rate.{" "}
              <Link href="/business" className="font-semibold text-gold underline">
                Ask for a quote
              </Link>
              .
            </p>
            <Link href="/account" className={cn(btn.base, btn.gold, "shrink-0")}>
              Book a free pickup <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </Container>
      </main>
      <Footer />
    </MotionConfig>
  );
}
