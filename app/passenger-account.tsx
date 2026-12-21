"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowRight, MessageSquareText, Smartphone, X } from "lucide-react";
import type { Vehicle } from "@/lib/vehicle-details";
import styles from "./passenger-account.module.css";
export type Account = {
  id: string;
  name: string;
  phone: string;
  email: string;
  revision: number;
  locations: { id: string; label: string; address: string }[];
  preferences: Partial<{
    vehicle: Vehicle;
    passengers: number;
    luggage: number;
    bookingUpdates: boolean;
    locationAccess: boolean;
  }>;
};
export type Session = {
  account: Account | null;
  required: boolean;
  configured: boolean;
};
export async function accountRequest(action: string, body?: unknown) {
  const r = await fetch(
    "/api/passenger/" + action,
    body === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Please try again.");
  return data;
}
export function PassengerAccount({
  session,
  onChange,
  checkout = false,
}: {
  session: Session;
  onChange: (s: Session) => void;
  checkout?: boolean;
}) {
  const a = session.account;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (!a) {
    return <MobileSignIn session={session} onChange={onChange} checkout={checkout} />;
  }

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!a) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const result = await accountRequest("profile", {
        name: data.get("name"),
        email: data.get("email"),
        revision: a.revision,
      });
      onChange({ ...session, account: result.account });
      setMessage("Profile saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.card}>
      <h2>Passenger profile</h2>
      <form onSubmit={saveProfile}>
        <p>{a.phone} · Verified mobile</p>
        <label>
          Full name
          <input name="name" autoComplete="name" defaultValue={a.name} minLength={2} maxLength={100} required />
        </label>
        <label>
          Booking email
          <input name="email" type="email" autoComplete="email" defaultValue={a.email} required />
        </label>
        <div>
          <button disabled={busy}>{busy ? "Please wait…" : "Save profile"}</button>
          {!checkout && (
            <button type="button" disabled={busy} onClick={async () => {
              setBusy(true);
              try {
                await accountRequest("logout", {});
                onChange({ ...session, account: null });
                setMessage("");
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "Try again.");
              } finally {
                setBusy(false);
              }
            }}>Sign out</button>
          )}
        </div>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  );
}

function MobileSignIn({ session, onChange, checkout }: {
  session: Session;
  onChange: (session: Session) => void;
  checkout: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const enteringCode = step === "code";

  useEffect(() => {
    if (dialog.current?.open) input.current?.focus();
  }, [step]);

  function reset() {
    setStep("phone");
    setPhone("");
    setCode("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !session.configured) return;
    setBusy(true);
    setError("");
    try {
      const mobile = "+91" + phone;
      if (enteringCode) {
        await accountRequest("verify", { phone: mobile, code });
        const updated = await accountRequest("account");
        dialog.current?.close();
        onChange(updated);
      } else {
        await accountRequest("request", { phone: mobile });
        setStep("code");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.signInCard}>
      <div className={styles.prompt}>
        <span className={styles.promptIcon} aria-hidden="true"><Smartphone size={21} /></span>
        <div>
          <h2>{checkout ? "Verify your mobile to book" : "Sign in with your mobile"}</h2>
          <p>{session.configured ? "Use a one-time code to access your bookings." : "SMS verification is temporarily unavailable."}</p>
        </div>
      </div>
      <button type="button" className={styles.primaryAction} aria-haspopup="dialog" onClick={() => {
        dialog.current?.showModal();
        input.current?.focus();
      }}>Sign in <ArrowRight size={16} aria-hidden="true" /></button>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} aria-describedby={titleId + "-hint"}
        onClose={reset} onCancel={event => { if (busy) event.preventDefault(); }}
        onClick={event => { if (!busy && event.target === dialog.current) dialog.current?.close(); }}>
        <div className={styles.surface}>
          <button type="button" className={styles.close} aria-label="Close sign in" disabled={busy}
            onClick={() => dialog.current?.close()}><X size={18} aria-hidden="true" /></button>
          <div key={step} className={styles.step}>
            <div className={styles.stepHeading}>
              <span className={styles.stepIcon} aria-hidden="true">
                {enteringCode ? <MessageSquareText /> : <Smartphone />}
              </span>
              <h2 id={titleId}>{enteringCode ? "Check your messages" : "Enter your mobile number"}</h2>
            </div>
            <p id={titleId + "-hint"}>{enteringCode
              ? `Enter the code sent to +91 ${phone.slice(0, 5)} ${phone.slice(5)}.`
              : session.configured ? "We’ll text you a one-time verification code." : "SMS verification is temporarily unavailable. Please try again later."}</p>
            <form onSubmit={submit}>
              <label htmlFor={titleId + "-field"}>{enteringCode ? "Verification code" : "Indian mobile number"}</label>
              <div className={styles.inputGroup}>
                {!enteringCode && <span aria-hidden="true">+91</span>}
                <input ref={input} id={titleId + "-field"} type={enteringCode ? "text" : "tel"}
                  className={enteringCode ? styles.codeInput : undefined}
                  autoComplete={enteringCode ? "one-time-code" : "tel-national"} inputMode="numeric"
                  placeholder={enteringCode ? "Enter code" : "10-digit mobile number"} required
                  pattern={enteringCode ? "[0-9]{6,8}" : "[6-9][0-9]{9}"} readOnly={busy}
                  value={enteringCode ? code : phone}
                  onChange={event => {
                    const digits = event.target.value.replace(/\D/g, "");
                    if (enteringCode) setCode(digits.slice(0, 8));
                    else setPhone((digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits).slice(0, 10));
                    setError("");
                  }} />
              </div>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <button className={styles.primaryAction} disabled={busy || !session.configured}>
                {busy ? (enteringCode ? "Verifying…" : "Sending…") : (enteringCode ? "Verify code" : "Send code")}
                {!busy && <ArrowRight size={16} aria-hidden="true" />}
              </button>
              {enteringCode && <button type="button" className={styles.changeNumber} disabled={busy}
                onClick={() => { setError(""); setCode(""); setStep("phone"); }}>Change number or resend</button>}
            </form>
          </div>
        </div>
      </dialog>
    </section>
  );
}

export function LinkGuestBooking({ onLinked }: { onLinked: () => void }) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <details className={styles.card}>
      <summary>Link an earlier guest booking</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          setBusy(true);
          try {
            await accountRequest("claim", { id: new FormData(form).get("id") });
            form.reset();
            setMessage("Booking linked to your account.");
            onLinked();
          } catch (e) {
            setMessage(e instanceof Error ? e.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Booking reference
          <input required name="id" maxLength={64} placeholder="ALN-…" />
        </label>
        <button disabled={busy}>Link booking</button>
      </form>
      {message && <p role="status">{message}</p>}
    </details>
  );
}
