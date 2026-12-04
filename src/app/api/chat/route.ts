import { cleanMessages, systemPrompt } from "@/lib/chat";
import { activePincodes } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "openai/gpt-oss-120b";
const LIMIT = 20;
const WINDOW_MS = 10 * 60_000;
// shortcut: counted per server instance and lost on restart; use the host's firewall rate limit or a shared store if the bot is abused.
const recent = new Map<string, number[]>();

/** Up to LIMIT questions per visitor (by IP address) every ten minutes, so nobody can run up the Groq bill. */
function allowed(ip: string): boolean {
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= LIMIT) return false;
  if (recent.size > 5000) recent.clear();
  recent.set(ip, [...times, now]);
  return true;
}

/** One answer from Bondhu, the website chat helper. The Groq key stays on the server. */
export async function POST(req: Request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) return Response.json({ error: "chat_off" }, { status: 503 });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!allowed(ip)) return Response.json({ error: "too_many" }, { status: 429 });

  const messages = cleanMessages((await req.json().catch(() => null))?.messages);
  if (!messages) return Response.json({ error: "bad_request" }, { status: 400 });
  const pins = await activePincodes().catch((): string[] => []);

  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "system", content: systemPrompt(pins) }, ...messages],
      temperature: 0.5,
      max_completion_tokens: 1024,
      reasoning_effort: "low",
      include_reasoning: false,
    }),
    signal: AbortSignal.timeout(25_000),
  }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  const reply: unknown = data?.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) {
    console.error("chat: Groq answered", res?.status ?? "nothing");
    return Response.json({ error: res?.status === 429 ? "busy" : "chat_failed" }, { status: 502 });
  }
  return Response.json({ reply: reply.trim() });
}
