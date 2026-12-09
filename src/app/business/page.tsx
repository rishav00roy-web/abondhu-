import { MotionConfig } from "framer-motion";
import { BadgeCheck, CalendarClock, Scale, Truck, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Nav } from "@/components/site/Nav";
import { Closing, Footer } from "@/components/site/Sections";
import { Container, Eyebrow } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Scrap pickup for businesses | Abondhu",
  description:
    "Shops, offices, hotels, schools, tea estates and warehouses: a verified scrap dealer weighs your scrap on site and pays on the spot. One clear-out or a fixed day every month.",
  alternates: { canonical: "/business" },
};

const POINTS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Truck, title: "Any size of load", body: "From a few cartons to a full truck. Bigger loads get a dealer with a vehicle to match." },
  { icon: Scale, title: "Weighed in front of you", body: "Every kind of scrap goes on a digital scale, with an item-by-item receipt for your accounts." },
  { icon: CalendarClock, title: "Once or on a schedule", body: "A single clear-out, or the same day every week, every two weeks or every month." },
  { icon: BadgeCheck, title: "Verified dealers only", body: "We check each dealer's Aadhaar and trade licence, and the ID of every worker they send." },
];

/** For businesses: what they get, then one short form. The admin calls back and arranges a dealer. */
export default function BusinessPage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main" className="bg-cream pb-16 pt-28 sm:pb-24 sm:pt-36">
        <Container>
          <div className="max-w-3xl">
            <Eyebrow>For businesses</Eyebrow>
            <h1 className="mt-4 font-serif text-4xl text-navy md:text-5xl">Your business scrap, cleared on time</h1>
            <p className="mt-5 max-w-[60ch] text-[17px] font-light leading-relaxed text-muted">
              Shops, offices, hotels, schools, tea estates and warehouses all pile up cartons, paper, metal and old machines.
              Tell us what you have. We send a verified local dealer who weighs it on site and pays you on the spot. Pickup is free.
            </p>
          </div>

          <ul className="mt-12 grid gap-px overflow-hidden border border-navy/10 bg-navy/10 sm:grid-cols-2 lg:grid-cols-4">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="grid content-start gap-3 bg-white p-6 sm:p-7">
                <Icon className="size-5 text-forest" strokeWidth={1.75} aria-hidden />
                <h2 className="font-serif text-xl text-navy">{title}</h2>
                <p className="text-sm font-light leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ul>

          <div id="request" className="mt-16 grid scroll-mt-24 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
            <div className="grid content-start gap-4">
              <h2 className="font-serif text-3xl text-navy md:text-4xl">Ask for a pickup</h2>
              <p className="max-w-[40ch] font-light leading-relaxed text-muted">
                Abondhu doesn&apos;t buy scrap. The dealer buys it from you at the rate you agree when it is weighed.
                Open in Jorhat now; from other cities, send a request and we call you when dealers join near you.
              </p>
            </div>
            <div className="min-w-0"><EnquiryForm kind="business" /></div>
          </div>
        </Container>
      </main>
      <Closing />
      <Footer />
    </MotionConfig>
  );
}
