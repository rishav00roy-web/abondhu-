import { MotionConfig } from "framer-motion";
import { Apple, CalendarCheck, HandCoins, Package, ShieldCheck, Trash2, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Nav } from "@/components/site/Nav";
import { Closing, Footer } from "@/components/site/Sections";
import { Container, Eyebrow } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Zero-waste housing societies: a regular Scrap Day | Abondhu",
  description:
    "Give your apartment, colony or township a regular Scrap Day. A verified dealer weighs each home's scrap and pays on the spot, and kitchen waste becomes compost.",
  alternates: { canonical: "/societies" },
};

const STEPS: { icon: LucideIcon; title: string; body: React.ReactNode }[] = [
  { icon: CalendarCheck, title: "Choose your Scrap Day", body: "Every week, every two weeks or every month, on the day that suits your residents." },
  {
    icon: Package,
    title: "Homes keep dry scrap ready",
    body: (
      <>
        Paper, cartons, metal, bottles and old gadgets, kept apart and dry. Our{" "}
        <Link href="/waste-guide" className="font-semibold text-forest underline">waste guide</Link> shows what goes where.
      </>
    ),
  },
  { icon: HandCoins, title: "A verified dealer comes", body: "At the gate or door to door. Each home's scrap is weighed in front of them and paid for on the spot." },
  {
    icon: Apple,
    title: "Kitchen waste turns to compost",
    body: (
      <>
        Dealers don&apos;t take food waste. Homes compost it with our{" "}
        <Link href="/#compost" className="font-semibold text-forest underline">compost kit</Link>, and we buy back the compost they don&apos;t need.
      </>
    ),
  },
];

const GAINS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Trash2, title: "Less in the bins", body: "Dry scrap goes for recycling instead of the dump, the drain or a fire." },
  { icon: ShieldCheck, title: "One known dealer", body: "The same verified dealer on the same day, with ID-checked workers. No strangers at the door." },
  { icon: HandCoins, title: "Fair for every home", body: "Each household is weighed and paid for its own scrap. No middleman takes a cut." },
];

/** Our take on a zero-waste society programme: a regular Scrap Day, set up through one short form. */
export default function SocietiesPage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main" className="bg-cream pb-16 pt-28 sm:pb-24 sm:pt-36">
        <Container>
          <div className="max-w-3xl">
            <Eyebrow>For housing societies and townships</Eyebrow>
            <h1 className="mt-4 font-serif text-4xl text-navy md:text-5xl">A zero-waste colony starts with one Scrap Day</h1>
            <p className="mt-5 max-w-[60ch] text-[17px] font-light leading-relaxed text-muted">
              Apartments, gated colonies and townships can set a regular day when a verified scrap dealer visits. Residents sell
              their dry scrap without chasing anyone, kitchen waste becomes compost, and far less ends up in the bins.
            </p>
          </div>

          <h2 className="mt-14 font-serif text-3xl text-navy md:text-4xl">How it works</h2>
          <ol className="mt-6 grid gap-px overflow-hidden border border-navy/10 bg-navy/10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="grid content-start gap-3 bg-white p-6 sm:p-7">
                <span className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-cream text-forest">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="font-mono text-sm text-gold" aria-hidden>0{i + 1}</span>
                </span>
                <h3 className="font-serif text-xl text-navy">{title}</h3>
                <p className="text-sm font-light leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>

          <ul className="mt-10 grid gap-6 sm:grid-cols-3">
            {GAINS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-1 size-5 shrink-0 text-forest" strokeWidth={1.75} aria-hidden />
                <span className="grid gap-1">
                  <span className="font-semibold text-navy">{title}</span>
                  <span className="text-sm font-light leading-relaxed text-muted">{body}</span>
                </span>
              </li>
            ))}
          </ul>

          <div id="request" className="mt-16 grid scroll-mt-24 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
            <div className="grid content-start gap-4">
              <h2 className="font-serif text-3xl text-navy md:text-4xl">Start a Scrap Day</h2>
              <p className="max-w-[40ch] font-light leading-relaxed text-muted">
                A committee member or resident can send this. We call back to fix the day and time, and tell residents what to keep ready.
                Free for the society. Open in Jorhat now; other cities can sign up and we call when dealers join.
              </p>
            </div>
            <div className="min-w-0"><EnquiryForm kind="society" /></div>
          </div>
        </Container>
      </main>
      <Closing />
      <Footer />
    </MotionConfig>
  );
}
