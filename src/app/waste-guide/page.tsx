import { MotionConfig } from "framer-motion";
import { Apple, Laptop, Newspaper, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/site/Nav";
import { Closing, Footer } from "@/components/site/Sections";
import { Container, Eyebrow } from "@/components/site/ui";
import { WHATSAPP_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Know your waste: a sorting guide | Abondhu",
  description:
    "Sort home waste into four kinds: dry recyclables and e-waste a scrap dealer buys, kitchen waste you compost, and hazardous waste for your town's collector.",
  alternates: { canonical: "/waste-guide" },
};

type Kind = {
  title: string;
  icon: LucideIcon;
  goes: string;
  /** true when a scrap dealer buys it, so the label reads as good news */
  sells: boolean;
  items: string[];
  tip: string;
};

const KINDS: Kind[] = [
  {
    title: "Dry recyclables",
    icon: Newspaper,
    goes: "Sell to a scrap dealer",
    sells: true,
    items: [
      "Newspaper, books, copies and magazines",
      "Cardboard boxes and cartons",
      "Iron, steel, aluminium, copper and brass",
      "Plastic bottles, buckets and hard plastic",
    ],
    tip: "Keep it dry. Flatten boxes and rinse bottles. Clean, sorted scrap gets a better rate.",
  },
  {
    title: "E-waste and appliances",
    icon: Laptop,
    goes: "Sell to a scrap dealer",
    sells: true,
    items: [
      "Phones, laptops and tablets, working or not",
      "Chargers, cables and old gadgets",
      "TVs, fridges, ACs and washing machines",
    ],
    tip: "Back up and wipe your data, and take out the SIM and memory card before the pickup.",
  },
  {
    title: "Kitchen waste",
    icon: Apple,
    goes: "Compost it at home",
    sells: false,
    items: [
      "Vegetable and fruit peels",
      "Leftover food, tea leaves and coffee grounds",
      "Eggshells and old flowers",
    ],
    tip: "Scrap dealers don't take it. Turn it into compost with our kit, and we buy what you don't need.",
  },
  {
    title: "Hazardous and other waste",
    icon: TriangleAlert,
    goes: "Give to your town's waste collector",
    sells: false,
    items: [
      "Old medicines, syringes and blades",
      "Sanitary pads and diapers",
      "Paint, pesticide and chemical cans",
      "Tube lights, CFL bulbs and small cells",
      "Chip packets, thermocol and dirty plastic",
    ],
    tip: "Keep it in a separate bag, away from the rest. Wrap pads, diapers and sharp things in paper and mark them.",
  },
];

/** Know your waste: which kind of home waste goes where. Dealers buy the first two; the rest stays off a pickup. */
export default function WasteGuidePage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main" className="bg-cream pb-16 pt-28 sm:pb-24 sm:pt-36">
        <Container>
          <div className="max-w-3xl">
            <Eyebrow>Know your waste</Eyebrow>
            <h1 className="mt-4 font-serif text-4xl text-navy md:text-5xl">Sort it in four</h1>
            <p className="mt-5 max-w-[60ch] text-[17px] font-light leading-relaxed text-muted">
              Keep four bags or bins at home. Sorted waste stays clean, so a dealer pays more for it and less of it ends up in
              a landfill or a river.
            </p>
          </div>

          <ul className="mt-12 grid gap-px overflow-hidden border border-navy/10 bg-navy/10 md:grid-cols-2">
            {KINDS.map((k, i) => (
              <li key={k.title} className="grid content-start gap-4 bg-white p-6 sm:p-8">
                <div className="flex items-center gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-cream text-forest">
                    <k.icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <div className="grid gap-0.5">
                    <h2 className="font-serif text-2xl text-navy">
                      <span className="sr-only">{i + 1}. </span>
                      {k.title}
                    </h2>
                    <p className={k.sells ? "text-sm font-semibold text-forest" : "text-sm font-semibold text-ink/70"}>{k.goes}</p>
                  </div>
                </div>
                <ul className="grid gap-1.5 text-[15px] leading-relaxed text-ink/80">
                  {k.items.map((item) => (
                    <li key={item} className="ml-5 list-disc marker:text-gold">
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="border-t border-navy/10 pt-4 text-sm font-light leading-relaxed text-muted">{k.tip}</p>
              </li>
            ))}
          </ul>

          <p className="mt-8 max-w-[60ch] text-[15px] font-light leading-relaxed text-muted">
            Want the compost kit? See it on the{" "}
            <Link href="/#compost" className="font-semibold text-forest underline">
              home page
            </Link>
            . Not sure where something goes? Ask us on{" "}
            <a href={WHATSAPP_URL} className="font-semibold text-forest underline">
              WhatsApp
            </a>
            .
          </p>
        </Container>
      </main>
      <Closing />
      <Footer />
    </MotionConfig>
  );
}
