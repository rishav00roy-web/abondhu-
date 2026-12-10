import { MotionConfig } from "framer-motion";
import type { Metadata } from "next";
import { BookingBar } from "@/components/site/BookingBar";
import { CompostKit } from "@/components/site/CompostKit";
import { EcoImpact } from "@/components/site/EcoImpact";
import { Hero } from "@/components/site/Hero";
import { Nav } from "@/components/site/Nav";
import { SellTiles } from "@/components/site/SellTiles";
import { VendorCta } from "@/components/site/VendorCta";
import { WhatWeBuy } from "@/components/site/WhatWeBuy";
import { WhoFor } from "@/components/site/WhoFor";
import { Closing, Faq, Footer, HowItWorks, TrustStrip } from "@/components/site/Sections";
import { ecoImpact } from "@/lib/server/eco-impact";
import { SITE_JSON_LD } from "@/lib/structured-data";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Rebuilt at most once an hour, so the eco-impact numbers stay fresh without a database call per visit.
export const revalidate = 3600;

export default async function Home() {
  const impact = await ecoImpact();
  return (
    <MotionConfig reducedMotion="user">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_JSON_LD }} />
      <Nav />
      <main id="main">
        <Hero />
        <SellTiles />
        <TrustStrip />
        <HowItWorks />
        <EcoImpact data={impact} />
        <WhatWeBuy />
        <WhoFor />
        <BookingBar />
        <CompostKit />
        <VendorCta />
        <Faq />
        <Closing />
      </main>
      <Footer />
    </MotionConfig>
  );
}
