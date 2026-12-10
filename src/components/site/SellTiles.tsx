"use client";

import { ArrowRight, Cable, Check, Laptop, LoaderCircle, MapPin, Milk, Newspaper, Package, Wrench, type LucideIcon } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { isJorhatPin, saveDraft, type SCRAP_TYPES } from "@/lib/booking";
import { getSupabase, NETWORK_ERR } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { Container } from "./ui";

/** Each tile is one booking scrap kind (SCRAP_TYPES in lib/booking). */
const TILES: { label: string; kind: (typeof SCRAP_TYPES)[number]; icon: LucideIcon }[] = [
  { label: "Paper", kind: "Newspaper and books", icon: Newspaper },
  { label: "Cardboard", kind: "Cardboard and cartons", icon: Package },
  { label: "Plastic", kind: "Plastic", icon: Milk },
  { label: "Iron, steel", kind: "Iron and steel", icon: Wrench },
  { label: "Copper, brass", kind: "Aluminium, copper and brass", icon: Cable },
  { label: "Phones, TVs", kind: "Old phones, laptops and TVs", icon: Laptop },
];

type PinState = { pin: string; result: "open" | "closed" | "error" | null; busy: boolean };

/**
 * Phone home, app style: "What do you want to sell?" tiles that fill in the booking form,
 * and a pincode check so people know before logging in whether pickups reach them.
 */
/** `photos`: tile kind to picture URL, for the pictures that exist (the page checks the files at build). */
export function SellTiles({ photos = {} }: { photos?: Record<string, string> }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [going, setGoing] = useState(false);
  const [p, setP] = useState<PinState>({ pin: "", result: null, busy: false });

  const toggle = (kind: string) => setPicked((k) => (k.includes(kind) ? k.filter((x) => x !== kind) : [...k, kind]));

  function go() {
    // Keep the tile order, so the booking rows read the same as the grid.
    saveDraft({ kinds: TILES.map((t) => t.kind).filter((k) => picked.includes(k)), ...(p.result === "open" ? { pin: p.pin } : {}) });
    setGoing(true);
    router.push("/account");
  }

  async function check(e: FormEvent) {
    e.preventDefault();
    const pin = p.pin.trim();
    if (!isJorhatPin(pin)) return setP((s) => ({ ...s, result: "closed" }));
    const sb = getSupabase();
    if (!sb) return setP((s) => ({ ...s, result: "error" }));
    setP((s) => ({ ...s, busy: true }));
    const { data, error } = await sb.from("pincodes").select("pincode").eq("pincode", pin).eq("is_active", true).maybeSingle();
    setP((s) => ({ ...s, busy: false, result: error ? "error" : data ? "open" : "closed" }));
  }

  const n = picked.length;
  return (
    <section aria-labelledby="sell-title" className="bg-white pb-12 pt-8 md:hidden">
      <Container className="grid gap-8">

        <div className="grid gap-4">
          <div>
            <h2 id="sell-title" className="font-serif text-2xl text-navy">What do you want to sell?</h2>
            <p className="mt-1 text-sm text-muted">Tap all that apply. We fill in the booking for you.</p>
          </div>
          <ul className="grid grid-cols-3 gap-2.5">
            {TILES.map(({ label, kind, icon: Icon }) => {
              const on = picked.includes(kind);
              return (
                <li key={kind}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(kind)}
                    className={cn(
                      "relative flex w-full flex-col items-center gap-2 rounded-lg border bg-white px-1 pb-3 pt-4 text-xs font-semibold text-ink transition-[border-color,transform] duration-150 active:scale-[0.97]",
                      on ? "border-forest ring-1 ring-forest" : "border-navy/12",
                    )}
                  >
                    {on && (
                      <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-forest text-white">
                        <Check className="size-3" strokeWidth={3} aria-hidden />
                      </span>
                    )}
                    {photos[kind] ? (
                      <Image src={photos[kind]} alt="" width={72} height={72} className="size-16 rounded-md object-cover" />
                    ) : (
                      <span className="grid size-12 place-items-center rounded-full bg-cream text-forest">
                        <Icon className="size-6" strokeWidth={1.75} aria-hidden />
                      </span>
                    )}
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            onClick={go}
            disabled={going}
            className="flex h-13 items-center justify-center gap-2 rounded-sm bg-forest text-xs font-bold uppercase tracking-[0.15em] text-white active:scale-[0.98] disabled:opacity-60"
          >
            {going ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
            {n ? `Continue with ${n} ${n === 1 ? "kind" : "kinds"}` : "Book a free pickup"}
            {!going && <ArrowRight className="size-4" aria-hidden />}
          </button>
        </div>
        <form onSubmit={check} className="grid gap-2 rounded-lg bg-cream p-4">
          <label htmlFor="pin-check" className="flex items-center gap-2 text-sm font-semibold text-navy">
            <MapPin className="size-4 text-gold" aria-hidden /> Do we pick up near you?
          </label>
          <div className="flex gap-2">
            <input
              id="pin-check"
              inputMode="numeric"
              autoComplete="postal-code"
              placeholder="Your pincode"
              maxLength={6}
              value={p.pin}
              onChange={(e) => setP({ pin: e.target.value.replace(/\D/g, ""), result: null, busy: false })}
              aria-describedby="pin-check-result"
              // w-0: a text box is about 250px wide by default, which pushed the page past the screen on phones narrower than 393px.
              className="h-11 w-0 flex-1 rounded-sm border border-navy/15 bg-white px-3 text-base text-ink focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold/60"
            />
            <button type="submit" disabled={p.busy || p.pin.length !== 6} className="h-11 rounded-sm bg-navy px-4 text-xs font-bold uppercase tracking-[0.12em] text-white disabled:opacity-50">
              {p.busy ? <LoaderCircle className="size-4 animate-spin" aria-label="Checking" /> : "Check"}
            </button>
          </div>
          <p id="pin-check-result" role="status" className={cn("text-sm", p.result === "open" ? "font-semibold text-forest" : "text-muted")}>
            {p.result === "open"
              ? "Yes, pickups are open in your area."
              : p.result === "closed"
                ? "Not yet. We are open in Jorhat now, with more cities soon."
                : p.result === "error"
                  ? NETWORK_ERR
                  : "Open in Jorhat now, more cities soon."}
          </p>
        </form>
      </Container>
    </section>
  );
}
