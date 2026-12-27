"use client";

import type { Session } from "@supabase/supabase-js";
import { ArrowRight, Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { btn } from "@/components/site/ui";
import { isMobile } from "@/lib/booking";
import { SMS_READY } from "@/lib/sms";
import { getSupabase } from "@/lib/supabase";
import { useAction } from "@/lib/use-action";
import { BookPickup, field, label } from "./BookPickup";
import { GoogleButton } from "./GoogleButton";
import { Profile } from "./Profile";
import { cn } from "@/lib/utils";

type Role = "customer" | "vendor" | "admin" | "viewer";
interface Profile {
  role: Role;
  full_name: string | null;
  email: string | null;
  phone: string | null;
}

/**
 * Customer login and account page.
 * Signed out: Google, or a 6-digit code by email (phone shows "Coming soon" until SMS_READY).
 * Signed in: customers book a pickup and see their pickups. Vendors and admins get a link to their own dashboards.
 */
export function CustomerAccount({ view = "book" }: { view?: "book" | "profile" }) {
  const sb = getSupabase();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!sb) return;
    // Fires once at start (also after the Google redirect lands back here) and on every login or logout.
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  return (
    // Grid children may shrink below their content (a long dropdown option would otherwise push the page wider on small phones).
    <section className="bg-cream px-4 pb-12 pt-28 sm:pb-20 sm:pt-32 [&_.grid>*]:min-w-0">
      {sb && session ? (
        // Signed in: wider page so the booking form has room.
        <div className="mx-auto w-full max-w-3xl">
          <Account session={session} view={view} />
        </div>
      ) : (
        <div className="mx-auto w-full max-w-md rounded-xl border border-navy/10 bg-white p-6 shadow-xl shadow-navy/5 sm:p-8">
          {!sb ? (
            <p className="text-muted">Login is not set up yet. Please try again later.</p>
          ) : session === undefined ? (
            <Loader2 className="mx-auto size-6 animate-spin text-navy" aria-label="Loading" />
          ) : (
            <Login />
          )}
        </div>
      )}
    </section>
  );
}

function Login() {
  const sb = getSupabase()!;
  const { busy, err, run } = useAction();
  const [googleErr, setGoogleErr] = useState("");
  const onGoogleError = useCallback((msg: string) => setGoogleErr(msg), []);
  const [by, setBy] = useState<"phone" | "email">(SMS_READY ? "phone" : "email");
  const [value, setValue] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");

  const target = by === "phone" ? "+91" + value.replace(/\D/g, "") : value.trim();

  const google = () =>
    run(async () => {
      const { error } = await sb.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/account` },
      });
      if (error) throw new Error(error.message);
    });

  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    setGoogleErr("");
    run(async () => {
      if (by === "phone" && !isMobile(value)) throw new Error("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.");
      if (by === "email" && !/^\S+@\S+\.\S+$/.test(target)) throw new Error("Enter a valid email address.");
      const { error } = by === "phone" ? await sb.auth.signInWithOtp({ phone: target }) : await sb.auth.signInWithOtp({ email: target });
      if (error) throw new Error(error.message);
      setSent(true);
    });
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { error } =
        by === "phone"
          ? await sb.auth.verifyOtp({ phone: target, token: code, type: "sms" })
          : await sb.auth.verifyOtp({ email: target, token: code, type: "email" });
      if (error) throw new Error("That code did not work. Check it and try again.");
    });
  };

  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <h1 className="font-serif text-3xl text-navy">Log in to sell your scrap</h1>
        <p className="text-muted">New here? Logging in creates your account.</p>
      </div>

      <GoogleButton
        onError={onGoogleError}
        fallback={
          <button
            type="button"
            onClick={google}
            disabled={busy}
            className="flex h-12 items-center justify-center gap-3 rounded-sm border border-navy/20 bg-white text-[15px] font-semibold text-ink transition-colors hover:border-navy hover:bg-navy/5 disabled:opacity-50"
          >
            <GoogleMark /> Continue with Google
          </button>
        }
      />

      <div className="flex items-center gap-3 text-xs uppercase tracking-[0.15em] text-faint">
        <span className="h-px flex-1 bg-navy/10" />
        or get a code
        <span className="h-px flex-1 bg-navy/10" />
      </div>

      {!sent ? (
        <form onSubmit={sendCode} className="grid gap-4">
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Get the code by">
            {(["phone", "email"] as const).map((k) => {
              const soon = k === "phone" && !SMS_READY;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={by === k}
                  disabled={soon}
                  onClick={() => { setBy(k); setValue(""); }}
                  className={cn(
                    "flex min-h-11 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-sm border px-2 py-1 text-sm font-semibold",
                    soon
                      ? "cursor-not-allowed border-navy/10 bg-sunk text-faint"
                      : by === k
                        ? "border-navy bg-navy text-white"
                        : "border-navy/15 text-navy",
                  )}
                >
                  {k === "phone" ? "Phone" : "Email"}
                  {soon && <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-bold text-navy">Coming soon</span>}
                </button>
              );
            })}
          </div>
          <label className="grid gap-2">
            <span className={label}>{by === "phone" ? "Mobile number" : "Email"}</span>
            {by === "phone" ? (
              <div className="flex">
                <span className="grid h-12 place-items-center rounded-l-sm border border-r-0 border-navy/15 bg-sunk px-3 text-ink">+91</span>
                <input className={cn(field, "rounded-l-none")} inputMode="numeric" autoComplete="tel-national" maxLength={10}
                  value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))} placeholder="98xxxxxxxx" />
              </div>
            ) : (
              <input className={field} type="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} placeholder="you@example.com" />
            )}
          </label>
          <button type="submit" disabled={busy || !value} className={cn(btn.base, btn.primary, "w-full")}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <>Send code <ArrowRight className="size-4" aria-hidden /></>}
          </button>
        </form>
      ) : (
        <form onSubmit={verify} className="grid gap-4">
          <label className="grid gap-2">
            <span className={label}>6-digit code sent to {by === "phone" ? target : value}</span>
            <input className={cn(field, "text-center text-xl tracking-[0.4em]")} inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
          </label>
          <button type="submit" disabled={busy || code.length !== 6} className={cn(btn.base, btn.primary, "w-full")}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : "Log in"}
          </button>
          <button type="button" onClick={() => { setSent(false); setCode(""); }} className="text-sm text-muted underline">
            Change {by === "phone" ? "number" : "email"}
          </button>
        </form>
      )}

      {googleErr && !err && <p role="alert" className="rounded-sm bg-red-50 p-3 text-sm text-danger">{googleErr}</p>}
      {err && <p role="alert" className="rounded-sm bg-red-50 p-3 text-sm text-danger">{err}</p>}
    </div>
  );
}

function Account({ session, view }: { session: Session; view: "book" | "profile" }) {
  const sb = getSupabase()!;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const uid = session.user.id;

  useEffect(() => {
    (async () => {
      const p = await sb.from("profiles").select("role, full_name, email, phone").eq("id", uid).single<Profile>();
      if (p.error) return setLoadErr("Could not load your account. Please refresh the page.");
      let prof = p.data;
      // Google gives us the person's name: save it the first time so we can greet them.
      const googleName = session.user.user_metadata?.full_name as string | undefined;
      if (!prof.full_name && googleName) {
        await sb.from("profiles").update({ full_name: googleName }).eq("id", uid);
        prof = { ...prof, full_name: googleName };
      }
      setProfile(prof);
    })();
  }, [sb, uid, session.user.user_metadata]);

  if (loadErr) return <p role="alert" className="text-danger">{loadErr}</p>;
  if (!profile) return <Loader2 className="mx-auto size-6 animate-spin text-navy" aria-label="Loading" />;

  const first = profile.full_name?.split(" ")[0];
  return (
    <div className="grid gap-8">
      <div className="grid gap-1">
        <h1 className="font-serif text-4xl text-navy">{first ? `Hello, ${first}` : "Hello"}</h1>
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
          <span className="min-w-0 break-all">{profile.email ?? profile.phone}</span>
          {profile.role === "customer" && (view === "profile" ? <Link href="/account" className="font-semibold text-forest underline">Book a pickup</Link> : <Link href="/account/profile" className="font-semibold text-forest underline">Your profile</Link>)}
        </p>
      </div>

      {profile.role !== "customer" && (
        <Link href={profile.role === "vendor" ? "/partner" : "/admin"} className={cn(btn.base, btn.gold, "w-full sm:w-auto sm:justify-self-start")}>
          Visit your dashboard <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}

      {profile.role === "customer" && (
        view === "profile" ? <Profile session={session} /> : <BookPickup />
      )}

      <button type="button" onClick={() => sb.auth.signOut()} className="inline-flex items-center justify-center gap-2 text-sm text-muted underline">
        <LogOut className="size-4" aria-hidden /> Log out
      </button>
    </div>
  );
}

/** Google's "G", as its sign-in button guidelines ask. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
