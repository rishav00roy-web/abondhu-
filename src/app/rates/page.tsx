import { MotionConfig } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/site/Nav";
import { Footer } from "@/components/site/Sections";
import { btn, Container, Eyebrow } from "@/components/site/ui";
import { BULK_KG, RATE_LIST } from "@/lib/site-data";
import { cn, inr } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Typical scrap rates: paper, metal, plastic, e-waste | Abondhu",
  description:
    "What scrap dealers usually pay per kilo or per piece for newspaper, cardboard, iron, copper, plastic, laptops, ACs and fridges. The dealer agrees the final rate at your door.",
  alternates: { canonical: "/rates" },
};

/** Full rate list, one section per kind, with jump links. Plain server page: no script needed to read it. */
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

          <nav aria-label="Kinds of scrap" className="sticky top-[calc(env(safe-area-inset-top)+80px)] z-10 -mx-1 mt-8 flex gap-2 overflow-x-auto px-1 py-2 [scrollbar-width:none]">
            {RATE_LIST.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="shrink-0 rounded-full border border-navy/15 bg-white px-4 py-2 text-sm font-semibold text-navy transition-colors hover:border-navy">
                {s.title}
              </a>
            ))}
          </nav>

          <div className="mt-6 grid gap-8 md:grid-cols-2">
            {RATE_LIST.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-40">
                <h2 id={`${s.id}-title`} className="mb-3 font-serif text-2xl text-navy">
                  {s.title}
                </h2>
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-navy/10 bg-white">
                  {s.items.map((i) => (
                    <li key={i.name} className="flex items-baseline justify-between gap-4 px-4 py-3">
                      <span className="text-[15px] font-medium text-ink">{i.name}</span>
                      <span className="shrink-0 font-mono text-[15px] font-bold text-navy tabular">
                        {inr(i.price)}
                        <span className="font-normal text-faint"> /{i.unit === "kg" ? "kg" : "piece"}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="mt-10 grid gap-5 rounded-lg bg-navy p-6 text-white sm:flex sm:items-center sm:justify-between sm:p-8">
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
