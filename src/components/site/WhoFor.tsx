import { ArrowRight, Building2, CarFront, Home, Store, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Stagger, StaggerItem } from "./motion";
import { Container, SectionHead } from "./ui";

const WHO: { icon: LucideIcon; title: string; body: string; href: string; cta: string; photo?: string }[] = [
  { icon: Home, title: "Homes", body: "Old newspapers, bottles, a broken cooler. Book a free pickup for any amount.", href: "/#book", cta: "Book a pickup" },
  { icon: Store, title: "Businesses", body: "Shops, offices, hotels, schools and tea estates. One clear-out or a fixed day every month.", href: "/business", cta: "For businesses" },
  { icon: Building2, title: "Housing societies", body: "Apartments, colonies and townships. A regular Scrap Day for every home, on a day you choose.", href: "/societies", cta: "For societies" },
  { icon: CarFront, title: "Old vehicles", body: "A bike, scooter, car or truck you no longer use. Send its details and we call you.", href: "/vehicle", cta: "Scrap a vehicle", photo: "/scrap/vehicle-hatchback.webp" },
];

/** Four ways in: a home books right here; businesses, societies and vehicle owners ask for a call back. */
export function WhoFor() {
  return (
    <section id="who" aria-labelledby="who-title" className="scroll-mt-20 bg-white pt-20 md:pt-28">
      <Container>
        <SectionHead eyebrow="Who it's for" title={<span id="who-title">Scrap from homes, shops, colonies and garages</span>} />
        <Stagger as="ul" className="grid gap-px overflow-hidden border border-navy/10 bg-navy/10 md:grid-cols-2 lg:grid-cols-4">
          {WHO.map(({ icon: Icon, title, body, href, cta, photo }) => (
            <StaggerItem as="li" key={title} className="bg-white">
              <Link href={href} className="group flex h-full flex-col items-start gap-4 p-6 transition-colors duration-200 hover:bg-cream sm:p-8">
                {photo ? (
                  <Image src={photo} alt="" width={160} height={160} className="size-20 rounded-lg bg-cream object-cover" />
                ) : (
                  <span className="grid size-12 place-items-center rounded-full bg-cream text-forest transition-colors duration-200 group-hover:bg-white">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                )}
                <h3 className="font-serif text-2xl text-navy">{title}</h3>
                <p className="text-[15px] font-light leading-relaxed text-muted">{body}</p>
                <span className="mt-auto inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-forest">
                  {cta} <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </Container>
    </section>
  );
}
