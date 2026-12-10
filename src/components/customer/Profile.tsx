"use client";

// The customer's own details. Phone and email come from the login; the rest is optional and
// pre-fills the booking form. Aadhaar goes to the server, which keeps it encrypted (see /api/profile/aadhaar).
// Changing the registered phone or email needs a code sent to the registered email (/api/profile/contact).
// Nothing can change while a pickup is booked; the database and the server check that too.
import type { Session } from "@supabase/supabase-js";
import { Check, Loader2, Lock, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { btn } from "@/components/site/ui";
import { digitsOnly, formatAadhaar } from "@/lib/aadhaar";
import { isJorhatPin, isMobile } from "@/lib/booking";
import { AREA_PINS, areaInLine, LOCALITIES, matchAreaPin, OTHER_AREA, pinForArea, withArea } from "@/lib/site-data";
import { authedFetch, getSupabase, isNetworkError, NETWORK_ERR, postJson } from "@/lib/supabase";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import { Field, field, label } from "./BookPickup";

const GENDERS = [["female", "Female"], ["male", "Male"], ["other", "Other"], ["unsaid", "Prefer not to say"]] as const;

interface Saved {
  locked: boolean; // a pickup is booked and not finished
  phone: string | null;
  email: string | null;
  last4: string | null;
  address: { line1: string; pincode: string } | null;
}

const empty = { name: "", phone: "", whatsapp: "", dob: "", gender: "", line1: "", area: LOCALITIES[0], pin: "", aadhaar: "", consent: false };
const local = (phone: string | null | undefined) => phone?.replace(/^\+91/, "") ?? "";

export function Profile({ session }: { session: Session }) {
  const sb = getSupabase()!;
  const uid = session.user.id;
  const [saved, setSaved] = useState<Saved | null>(null);
  const [f, setF] = useState(empty);
  const [done, setDone] = useState(false);
  const [changing, setChanging] = useState<"phone" | "email" | null>(null);
  const { busy, err, run } = useAction();
  const set = <K extends keyof typeof empty>(k: K, v: (typeof empty)[K]) => {
    setDone(false);
    setF((p) => ({ ...p, [k]: v }));
  };

  const load = useCallback(async () => {
    const [p, a, open] = await Promise.all([
      sb.from("profiles").select("full_name, phone, email, whatsapp, date_of_birth, gender, aadhaar_last4").eq("id", uid).single(),
      sb.from("addresses").select("line1, pincode").eq("profile_id", uid).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      sb.from("pickups").select("id", { count: "exact", head: true }).eq("customer_id", uid).not("status", "in", "(completed,cancelled)"),
    ]);
    const d = p.data;
    const line = a.data?.line1 ?? "";
    setSaved({ locked: !!open.count, phone: d?.phone ?? null, email: d?.email ?? session.user.email ?? null, last4: d?.aadhaar_last4 ?? null, address: a.data ?? null });
    setF({
      ...empty,
      name: d?.full_name ?? "",
      phone: local(d?.phone),
      whatsapp: local(d?.whatsapp),
      dob: d?.date_of_birth ?? "",
      gender: d?.gender ?? "",
      line1: line,
      ...matchAreaPin(areaInLine(line) ?? LOCALITIES[0], a.data?.pincode ?? ""),
    });
  }, [sb, uid, session.user.email]);

  useEffect(() => {
    // Fills the form once the profile has loaded.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // The header's "Your profile" link opens /account#profile; the section only exists once loaded.
  const ready = saved !== null;
  useEffect(() => {
    if (ready && location.hash === "#profile") document.getElementById("profile")?.scrollIntoView();
  }, [ready]);

  const save = () =>
    run(async () => {
      const name = f.name.trim();
      const phone = f.phone.replace(/\s/g, "");
      const whatsapp = f.whatsapp.replace(/\s/g, "");
      const line1 = f.line1.trim();
      const aadhaar = digitsOnly(f.aadhaar);
      if (name.length < 2) throw new Error("Please write your name.");
      if (!saved?.phone && !isMobile(phone)) throw new Error("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.");
      if (whatsapp && !isMobile(whatsapp)) throw new Error("Enter the WhatsApp number as 10 digits, starting with 6, 7, 8 or 9.");
      if (f.dob && (f.dob < "1900-01-01" || f.dob > new Date().toISOString().slice(0, 10))) throw new Error("Please check your date of birth.");
      if (line1 && line1.length < 5) throw new Error("Please write your house and street.");
      if (line1 && !isJorhatPin(f.pin)) throw new Error("Pickups are open in Jorhat for now. Enter a 6-digit pincode starting with 785.");
      if (aadhaar && !f.consent) throw new Error("Please tick the box to agree before saving your Aadhaar.");

      if (!saved?.phone) {
        await postJson("/api/vendor/contact", { phone }).catch((e: Error) => {
          throw new Error(e.message === "phone_taken" ? "This mobile number is already used by another account." : e.message);
        });
      }
      const { error } = await sb
        .from("profiles")
        .update({ full_name: name, whatsapp: whatsapp ? "+91" + whatsapp : null, date_of_birth: f.dob || null, gender: f.gender || null })
        .eq("id", uid);
      if (error) throw new Error(isNetworkError(error.message) ? NETWORK_ERR : "Could not save your details. Please try again.");

      // A new row, not an edit: past pickups keep the address they were booked at.
      const fullLine = withArea(line1, f.area);
      if (line1 && (fullLine !== saved?.address?.line1 || f.pin !== saved?.address?.pincode)) {
        const { error: addrErr } = await sb.from("addresses").insert({ profile_id: uid, label: "home", line1: fullLine, pincode: f.pin, is_default: true });
        if (addrErr?.code === "23503") throw new Error("We don't cover this pincode yet. WhatsApp us and we'll try to help.");
        if (addrErr) throw new Error(isNetworkError(addrErr.message) ? NETWORK_ERR : "Could not save your address. Please try again.");
      }
      if (aadhaar) await postJson("/api/profile/aadhaar", { aadhaar, consent: true });

      await load();
      setDone(true);
    });

  const removeAadhaar = () =>
    run(async () => {
      await authedFetch("/api/profile/aadhaar", { method: "DELETE" });
      await load();
    });

  if (!saved) return <Loader2 className="mx-auto size-6 animate-spin text-navy" aria-label="Loading" />;
  const areaPins = AREA_PINS[f.area];

  return (
    <form
      id="profile"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="grid scroll-mt-24 gap-5 rounded-sm border border-line bg-white p-6 sm:p-8"
    >
      <div className="grid gap-1">
        <h2 className="font-serif text-3xl text-navy">Your profile</h2>
        <p className="text-sm text-muted">Saved details fill in your next booking. Only your name and phone are needed.</p>
      </div>
      {saved.locked && (
        <p role="status" className="flex items-start gap-2 rounded-sm bg-[#FFF9E6] p-3 text-sm text-navy ring-1 ring-gold">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden /> You have a pickup booked, so your details are locked. You can change them after it is done or cancelled.
        </p>
      )}
      {/* min-w-0: a fieldset is otherwise as wide as its widest field, too wide for small phones */}
      <fieldset disabled={saved.locked || busy} className="grid min-w-0 gap-5 sm:grid-cols-2">
        <Field id="pf-name" label="Full name">
          <input id="pf-name" className={field} autoComplete="name" maxLength={100} value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field id="pf-phone" label="Mobile number">
          <div className="flex gap-2">
          <input
            id="pf-phone"
            className={cn(field, "flex-1", saved.phone && "bg-sunk! text-muted")}
            size={1} // with flex-1: lets the box shrink beside the Change button on small phones
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="98640 12345"
            maxLength={11}
            readOnly={!!saved.phone}
            value={f.phone}
            onChange={(e) => set("phone", e.target.value.replace(/[^\d ]/g, ""))}
          />
          {saved.phone && saved.email && <ChangeButton onClick={() => setChanging("phone")} />}
          </div>
        </Field>
        <Field id="pf-email" label="Email">
          <div className="flex gap-2">
          <input id="pf-email" className={cn(field, "flex-1 bg-sunk! text-muted")} size={1} type="email" readOnly value={saved.email ?? ""} placeholder="Not added" />
          {saved.email && <ChangeButton onClick={() => setChanging("email")} />}
          </div>
        </Field>
        {changing && saved.email && (
          <ChangeContact kind={changing} registered={saved.email} onClose={() => setChanging(null)} onDone={async () => { setChanging(null); await load(); }} />
        )}
        <Field id="pf-whatsapp" label="WhatsApp number (optional)">
          <input
            id="pf-whatsapp"
            className={field}
            type="tel"
            inputMode="tel"
            placeholder="Same as mobile? Leave empty"
            maxLength={11}
            value={f.whatsapp}
            onChange={(e) => set("whatsapp", e.target.value.replace(/[^\d ]/g, ""))}
          />
        </Field>
        <Field id="pf-dob" label="Date of birth (optional)">
          <input id="pf-dob" className={field} type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} value={f.dob} onChange={(e) => set("dob", e.target.value)} />
        </Field>
        <Field id="pf-gender" label="Gender (optional)">
          <select id="pf-gender" className={field} value={f.gender} onChange={(e) => set("gender", e.target.value)}>
            <option value="">Choose</option>
            {GENDERS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </Field>
        <Field id="pf-line1" label="Home address: house and street (optional)" wide>
          <input id="pf-line1" className={field} autoComplete="street-address" placeholder="House 12, near the Namghar" maxLength={200} value={f.line1} onChange={(e) => set("line1", e.target.value)} />
        </Field>
        <Field id="pf-area" label="Area in Jorhat">
          <select id="pf-area" className={field} value={f.area} onChange={(e) => { setDone(false); setF((p) => ({ ...p, area: e.target.value, pin: pinForArea(e.target.value, p.pin) })); }}>
            {LOCALITIES.map((a) => <option key={a}>{a}</option>)}
            <option>{OTHER_AREA}</option>
          </select>
        </Field>
        <Field id="pf-pin" label="Pincode">
          {areaPins ? (
            <select id="pf-pin" className={field} autoComplete="postal-code" value={f.pin} onChange={(e) => set("pin", e.target.value)}>
              {areaPins.map((p) => <option key={p}>{p}</option>)}
            </select>
          ) : (
            <input id="pf-pin" className={field} inputMode="numeric" autoComplete="postal-code" placeholder="785001" maxLength={6} value={f.pin} onChange={(e) => set("pin", e.target.value.replace(/\D/g, ""))} />
          )}
        </Field>

        <div className="grid gap-2 sm:col-span-2">
          <span className={label}>Aadhaar (optional)</span>
          {saved.last4 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-sunk px-4 py-3">
              <span className="flex items-center gap-2 font-mono text-ink">
                <ShieldCheck className="size-5 shrink-0 text-forest" aria-hidden /> XXXX XXXX {saved.last4}
              </span>
              <button type="button" onClick={removeAadhaar} className="text-sm font-semibold text-danger underline disabled:opacity-50">
                Remove
              </button>
            </div>
          ) : (
            <>
              <input
                id="pf-aadhaar"
                aria-label="Aadhaar number (optional)"
                className={cn(field, "font-mono tracking-[0.1em]")}
                inputMode="numeric"
                autoComplete="off"
                placeholder="1234 5678 9012"
                maxLength={14}
                value={f.aadhaar}
                onChange={(e) => set("aadhaar", formatAadhaar(e.target.value))}
              />
              {f.aadhaar && (
                <label className="flex items-start gap-3 text-sm text-muted">
                  <input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-forest" />
                  I agree that Abondhu keeps my Aadhaar number, encrypted, to confirm who I am. Only the last 4 digits are ever shown, and I can remove it any time.
                </label>
              )}
            </>
          )}
        </div>
      </fieldset>

      {err && <p role="alert" className="rounded-sm bg-red-50 p-3 text-sm text-danger">{err}</p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={busy || saved.locked} className={cn(btn.base, btn.primary, "w-full sm:w-auto")}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Save profile
        </button>
        {done && (
          <p role="status" className="flex items-center gap-2 text-sm font-semibold text-forest">
            <Check className="size-4" aria-hidden /> Saved
          </p>
        )}
      </div>
    </form>
  );
}

function ChangeButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="h-12 shrink-0 rounded-sm border border-navy/20 px-3 text-xs font-bold uppercase tracking-[0.1em] text-navy hover:border-navy disabled:opacity-50">
      Change
    </button>
  );
}

/** New phone or email, then the 6-digit code sent to the registered email, then the server makes the change. */
function ChangeContact({ kind, registered, onClose, onDone }: { kind: "phone" | "email"; registered: string; onClose: () => void; onDone: () => Promise<void> }) {
  const sb = getSupabase()!;
  const [value, setValue] = useState("");
  const [again, setAgain] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false); // the code worked; a retry (say, a number already taken) needs no new code
  const { busy, err, run } = useAction();
  const next = kind === "phone" ? value.replace(/\s/g, "") : value.trim().toLowerCase();

  const send = () =>
    run(async () => {
      if (kind === "phone" && !isMobile(next)) throw new Error("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.");
      if (kind === "email" && !/^\S+@\S+\.\S+$/.test(next)) throw new Error("Enter a valid email address.");
      if (kind === "email" && next !== again.trim().toLowerCase()) throw new Error("The two emails don't match. Check for a typo: you will log in with this one.");
      if (verified) return apply();
      const { error } = await sb.auth.signInWithOtp({ email: registered, options: { shouldCreateUser: false } });
      if (error) throw new Error(isNetworkError(error.message) ? NETWORK_ERR : "Could not send the code. Please wait a minute and try again.");
      setSent(true);
    });

  const apply = async () => {
    await postJson("/api/profile/contact", kind === "phone" ? { phone: next } : { email: next });
    await onDone();
  };

  const verify = () =>
    run(async () => {
      const { error } = await sb.auth.verifyOtp({ email: registered, token: code, type: "email" });
      if (error) throw new Error("That code did not work. Check it and try again.");
      setVerified(true);
      setSent(false); // if the change is refused, they can fix the value and try again
      await apply();
    });

  return (
    <div className="grid gap-3 rounded-sm border border-navy/15 bg-sunk p-4 sm:col-span-2">
      <p className="text-sm font-semibold text-navy">{kind === "phone" ? "Change your mobile number" : "Change your email"}</p>
      {!sent ? (
        <>
          <input
            aria-label={kind === "phone" ? "New mobile number" : "New email"}
            className={field}
            type={kind === "phone" ? "tel" : "email"}
            inputMode={kind === "phone" ? "tel" : "email"}
            placeholder={kind === "phone" ? "New mobile number" : "New email"}
            maxLength={kind === "phone" ? 11 : 200}
            value={value}
            onChange={(e) => setValue(kind === "phone" ? e.target.value.replace(/[^\d ]/g, "") : e.target.value)}
          />
          {kind === "email" && (
            <input aria-label="New email again" className={field} type="email" inputMode="email" placeholder="New email again" maxLength={200} value={again} onChange={(e) => setAgain(e.target.value)} />
          )}
          {!verified && <p className="text-sm text-muted">We send a 6-digit code to <b className="break-all text-ink">{registered}</b> to check it is you.</p>}
        </>
      ) : (
        <input
          aria-label="6-digit code"
          className={cn(field, "text-center font-mono text-xl tracking-[0.4em]")}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />
      )}
      {err && <p role="alert" className="rounded-sm bg-red-50 p-3 text-sm text-danger">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={sent ? verify : send} disabled={busy || (sent ? code.length !== 6 : !value)} className={cn(btn.base, btn.primary, "h-12!")}>
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} {sent ? "Verify and change" : verified ? "Change" : "Send code"}
        </button>
        <button type="button" onClick={onClose} className="text-sm text-muted underline">
          Cancel
        </button>
      </div>
    </div>
  );
}
