import { MotionConfig } from "framer-motion";
import type { Metadata } from "next";
import { CustomerAccountClient } from "@/components/client-only";
import { Nav } from "@/components/site/Nav";
import { Footer } from "@/components/site/Sections";

export const metadata: Metadata = {
  title: "Your profile | Abondhu",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main">
        <CustomerAccountClient view="profile" />
      </main>
      <Footer />
    </MotionConfig>
  );
}
