"use client";

import { Loader2, Send, X } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { BOT_NAME, MAX_CHARS, MAX_TURNS, type ChatMessage } from "@/lib/chat";
import { PHONE, WHATSAPP_URL } from "@/lib/site-data";
import { cn } from "@/lib/utils";

const GREETING = `Hi! I'm ${BOT_NAME}. Ask me about scrap pickups in Jorhat, what dealers buy, or the compost kit.`;
const ERRORS: Record<string, string> = {
  too_many: "That's a lot of questions at once. Please wait a few minutes, or ask us on WhatsApp.",
  chat_off: "The chat is off right now. Please ask us on WhatsApp.",
};

/** Reply text with its web addresses as links (a full stop after an address is not part of it). */
function Linked({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s)]*[^\s).,!?;:])/g).map((part, i) =>
    i % 2 ? <a key={i} href={part} className="break-all underline underline-offset-2">{part}</a> : <Fragment key={i}>{part}</Fragment>,
  );
}

/** Chat button in the corner and the Bondhu chat box it opens. Not shown on the admin pages. */
export function ChatBot() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, busy, error]);

  if (pathname?.startsWith("/admin")) return null;

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const question = input.trim();
    if (!question || busy) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-MAX_TURNS) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.reply !== "string") throw new Error(data.error);
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      setError(ERRORS[err instanceof Error ? err.message : ""] ?? "Sorry, I couldn't answer just now. Please try again, or ask us on WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  const bubble = "max-w-[85%] whitespace-pre-wrap rounded-lg px-3.5 py-2.5";

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label={`Chat with ${BOT_NAME}`}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="fixed inset-x-3 bottom-[calc(84px+var(--bar)+env(safe-area-inset-bottom))] z-40 flex max-h-[min(560px,calc(100dvh-120px-var(--bar)))] flex-col overflow-hidden rounded-lg border border-line bg-white shadow-2xl sm:left-auto sm:right-[max(12px,env(safe-area-inset-right))] sm:w-[380px]"
        >
          <div className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
            <Image src="/bondhu.webp" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full bg-cream" />
            <div className="min-w-0 flex-1">
              <p className="font-bold leading-tight">{BOT_NAME}</p>
              <p className="text-xs text-white/60">Abondhu helper</p>
            </div>
            <button type="button" onClick={close} aria-label="Close chat" className="grid size-9 place-items-center rounded-full hover:bg-white/10">
              <X className="size-5" />
            </button>
          </div>

          <div aria-live="polite" className="flex flex-1 flex-col gap-2 overflow-y-auto p-4 text-sm leading-relaxed">
            <p className={cn(bubble, "self-start bg-cream text-ink")}>{GREETING}</p>
            {messages.map((m, i) => (
              <p key={i} className={cn(bubble, m.role === "user" ? "self-end bg-navy text-white" : "self-start bg-cream text-ink")}>
                {m.role === "user" ? m.content : <Linked text={m.content} />}
              </p>
            ))}
            {busy && (
              <p className="flex items-center gap-2 self-start text-muted">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Thinking…
              </p>
            )}
            {error && (
              <p className="self-start text-danger">
                {error} <a href={WHATSAPP_URL} className="whitespace-nowrap underline">{PHONE}</a>
              </p>
            )}
            <div ref={end} />
          </div>

          <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
            <input
              ref={field}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_CHARS}
              placeholder="Ask a question"
              aria-label="Your question"
              className="h-11 min-w-0 flex-1 rounded-sm border border-line px-3 text-base outline-none focus:border-navy sm:text-sm"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-sm bg-navy text-white hover:bg-forest disabled:opacity-50">
              <Send className="size-4" />
            </button>
          </form>
          <p className="px-3 pb-3 text-[11px] leading-snug text-faint">Answers are written by AI and can be wrong. Please don&apos;t share personal details here.</p>
        </div>
      )}

      <button
        ref={button}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-label={open ? "Close chat" : `Chat with ${BOT_NAME}`}
        className="fixed bottom-[calc(12px+var(--bar)+var(--lift)+env(safe-area-inset-bottom))] right-[max(12px,env(safe-area-inset-right))] z-40 grid size-12 place-items-center overflow-hidden rounded-full bg-navy text-gold shadow-xl ring-2 ring-gold transition-[background-color,transform] hover:scale-105 hover:bg-forest sm:size-14"
      >
        {open ? <X className="size-6" /> : <Image src="/bondhu.webp" alt="" width={56} height={56} className="size-full" />}
      </button>
    </>
  );
}
