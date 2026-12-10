/**
 * Thank-you gifts for regular sellers, counted in completed pickups.
 * Lios Lab pays for these (Abondhu earns nothing per pickup), and the team sends each gift by hand.
 * Gift names are placeholders until Rishav picks the real ones.
 */
export const MILESTONES: readonly { at: number; gift: string; photo: string | null }[] = [
  { at: 10, gift: "Cloth shopping bag set", photo: null },
  { at: 20, gift: "Steel water bottle", photo: null },
  { at: 30, gift: "Home compost kit", photo: "/compost-kit.webp" },
];

/** Where a customer stands: milestones reached, the next one and how many pickups to go (null once all are reached). */
export function standing(done: number) {
  const n = Math.max(0, Math.floor(done));
  const reached = MILESTONES.filter((m) => n >= m.at);
  const next = MILESTONES.find((m) => n < m.at) ?? null;
  const prev = reached.at(-1)?.at ?? 0;
  return {
    reached,
    next,
    toGo: next ? next.at - n : 0,
    /** 0 to 1 along the way from the last milestone to the next */
    share: next ? (n - prev) / (next.at - prev) : 1,
  };
}

/** WhatsApp message for "Tell a friend": opens WhatsApp with the text ready, the person picks who gets it. */
export const SHARE_TEXT =
  "I sell my old newspaper and scrap through Abondhu. A verified dealer comes home, weighs it in front of you and pays on the spot. Book free: https://abondhu.com";
export const shareUrl = () => "https://wa.me/?text=" + encodeURIComponent(SHARE_TEXT);
