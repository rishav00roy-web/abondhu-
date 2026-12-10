import { MotionConfig } from "framer-motion";
import { CarFront, FileText, PhoneCall, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Nav } from "@/components/site/Nav";
import { Closing, Footer } from "@/components/site/Sections";
import { Container, Eyebrow } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Scrap your old vehicle | Abondhu",
  description: "Old bike, scooter, car or truck? Send its details and our team calls you with the next steps and the papers needed.",
  alternates: { canonical: "/vehicle" },
};

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: CarFront, title: "Tell us about it", body: "The kind of vehicle, its registration number and where it is." },
  { icon: PhoneCall, title: "We call you", body: "Within one working day, with the next steps and an offer." },
  { icon: FileText, title: "Papers sorted", body: "Our team tells you which papers to keep ready and handles the rest by email." },
];

/** Vehicle photos in public/scrap; each shows once its file exists (checked at build). */
const PHOTOS = [
  ["vehicle-scooter", "Old scooter"],
  ["vehicle-motorbike", "Old motorbike"],
  ["vehicle-hatchback", "Old hatchback car"],
  ["vehicle-sedan", "Old sedan car"],
  ["vehicle-auto", "Old auto-rickshaw"],
  ["vehicle-e-rickshaw", "Old e-rickshaw"],
  ["vehicle-scooty", "Old scooty"],
  ["vehicle-cargo", "Old cargo three-wheeler"],
].filter(([f]) => existsSync(join(process.cwd(), "public", "scrap", `${f}.webp`)));

/** Old vehicle scrapping: three steps and one short form. Saved as a 'vehicle' request for the admin, who calls back. */
export default function VehiclePage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main" className="bg-cream pb-16 pt-28 sm:pb-24 sm:pt-36">
        <Container>
          <div className="max-w-3xl">
            <Eyebrow>Vehicle scrapping</Eyebrow>
            <h1 className="mt-4 font-serif text-4xl text-navy md:text-5xl">Scrap your old vehicle</h1>
            <p className="mt-5 max-w-[60ch] text-[17px] font-light leading-relaxed text-muted">
              A bike, scooter, car or truck you no longer use? Send us its details. No charge to ask.
            </p>
          </div>

          {PHOTOS.length > 0 && (
            <ul className="mt-10 flex gap-3 overflow-x-auto pb-1 [scrollbar-width:none]">
              {PHOTOS.map(([f, alt]) => (
                <li key={f} className="shrink-0">
                  <Image src={`/scrap/${f}.webp`} alt={alt} width={200} height={200} className="size-36 rounded-lg bg-white object-cover sm:size-44" />
                </li>
              ))}
            </ul>
          )}

          <ol className="mt-12 grid gap-px overflow-hidden border border-navy/10 bg-navy/10 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="grid content-start gap-3 bg-white p-6 sm:p-7">
                <Icon className="size-5 text-forest" strokeWidth={1.75} aria-hidden />
                <h2 className="font-serif text-xl text-navy">
                  <span className="sr-only">Step {i + 1}: </span>
                  {title}
                </h2>
                <p className="text-sm font-light leading-relaxed text-muted">{body}</p>
              </li>
            ))}
          </ol>

          <div id="request" className="mt-16 grid scroll-mt-24 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
            <div className="grid content-start gap-4">
              <h2 className="font-serif text-3xl text-navy md:text-4xl">Send vehicle details</h2>
              <p className="max-w-[40ch] font-light leading-relaxed text-muted">Keep the registration certificate (RC) handy. We will ask for it when we call.</p>
            </div>
            <div className="min-w-0"><EnquiryForm kind="vehicle" /></div>
          </div>
        </Container>
      </main>
      <Closing />
      <Footer />
    </MotionConfig>
  );
}
