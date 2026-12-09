import { MotionConfig } from "framer-motion";
import { Clock, Mail, MessageCircle, Phone, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { EnquiryForm } from "@/components/site/EnquiryForm";
import { Nav } from "@/components/site/Nav";
import { Footer } from "@/components/site/Sections";
import { Container, Eyebrow } from "@/components/site/ui";
import { CONTACT_EMAIL, HOURS, PHONE, PHONE_E164, WHATSAPP_URL } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "Contact | Abondhu",
  description: `Call or WhatsApp ${PHONE}, email ${CONTACT_EMAIL}, or send us a message. ${HOURS}.`,
  alternates: { canonical: "/contact" },
};

const WAYS: { icon: LucideIcon; label: string; value: string; href?: string }[] = [
  { icon: MessageCircle, label: "WhatsApp", value: PHONE, href: WHATSAPP_URL },
  { icon: Phone, label: "Call", value: PHONE, href: `tel:${PHONE_E164}` },
  { icon: Mail, label: "Email", value: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
  { icon: Clock, label: "Hours", value: HOURS },
];

/** How to reach us, and a short message form that lands on the admin page. */
export default function ContactPage() {
  return (
    <MotionConfig reducedMotion="user">
      <Nav />
      <main id="main" className="bg-cream pb-16 pt-28 sm:pb-24 sm:pt-36">
        <Container className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
          <div className="grid content-start gap-6">
            <div>
              <Eyebrow>Contact</Eyebrow>
              <h1 className="mt-4 font-serif text-4xl text-navy md:text-5xl">Talk to us</h1>
              <p className="mt-5 max-w-[44ch] text-[17px] font-light leading-relaxed text-muted">
                Questions about a pickup, a dealer or the compost kit? Message us, or send the form and we get back to you.
              </p>
            </div>
            <ul className="grid gap-4">
              {WAYS.map(({ icon: Icon, label, value, href }) => (
                <li key={label} className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-forest">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="grid min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-navy">{label}</span>
                    {href ? (
                      <a href={href} className="break-words font-medium text-forest underline-offset-2 hover:underline">{value}</a>
                    ) : (
                      <span className="text-ink">{value}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0"><EnquiryForm kind="contact" /></div>
        </Container>
      </main>
      <Footer />
    </MotionConfig>
  );
}
