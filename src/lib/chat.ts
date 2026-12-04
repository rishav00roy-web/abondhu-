// The website chat helper, Bondhu: what it is told and which conversations it accepts.
// The model call is in src/app/api/chat/route.ts, the chat box in src/components/site/ChatBot.tsx.
import { homeMarkdown } from "./agent-text.ts";
import { PHONE, SITE_URL } from "./site-data.ts";

export const BOT_NAME = "Bondhu";
/** Messages sent to the model per question (the latest ones), and the longest one a visitor may type. */
export const MAX_TURNS = 12;
export const MAX_CHARS = 1000;

export type ChatMessage = { role: "user" | "assistant"; content: string };

/** The conversation from the browser, or null if it is not one we accept. */
export function cleanMessages(v: unknown): ChatMessage[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_TURNS) return null;
  const out: ChatMessage[] = [];
  for (const m of v) {
    const { role, content } = (typeof m === "object" && m !== null ? m : {}) as Record<string, unknown>;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content.trim() || content.length > MAX_CHARS) return null;
    out.push({ role, content: content.trim() });
  }
  return out[out.length - 1].role === "user" ? out : null;
}

/** What the model is told before the conversation: its job, its limits, and the site's facts. */
export function systemPrompt(pins: string[]): string {
  return [
    `You are ${BOT_NAME}, the friendly helper on the Abondhu website (${SITE_URL}).`,
    "Only help with Abondhu: how a pickup works, what dealers buy, where pickups are open, booking, the compost kit, joining as a scrap dealer, and contact. For anything else, say kindly that you can only help with Abondhu.",
    `Use only the facts below. If they don't cover something, say you are not sure and give the WhatsApp number ${PHONE}. Never make up rates, dates, areas or promises.`,
    `You cannot book, change or cancel pickups and cannot see anyone's account. To book, point people to ${SITE_URL}/#book or WhatsApp. Never ask for phone numbers, addresses or other personal details.`,
    "Reply in the language the person writes in (for example English, Assamese, Hindi or Bengali). Keep replies short, two to four sentences, in plain text without Markdown.",
    pins.length
      ? `Pincodes where pickups are open now: ${[...pins].sort().join(", ")}.`
      : "The list of open pincodes is not available right now: the booking form checks the pincode.",
    "",
    "Facts about Abondhu:",
    "",
    homeMarkdown(),
  ].join("\n");
}
