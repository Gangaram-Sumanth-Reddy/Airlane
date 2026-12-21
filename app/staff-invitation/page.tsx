"use client";
import { useState } from "react";
import Link from "next/link";
import s from "../admin/operations.module.css";
export default function Invitation() {
  const [feedback, setFeedback] = useState(""),
    [done, setDone] = useState(false),
    [busy, setBusy] = useState(false);
  return (
    <main className={s.login}>
      <section className={s.loginCard}>
        <h1>Accept staff invitation</h1>
        {done ? (
          <Link href="/admin">Sign in to Airlane</Link>
        ) : (
          <form
            className={s.workForm}
            onSubmit={async (e) => {
              e.preventDefault();
              const password = new FormData(e.currentTarget).get("password");
              setBusy(true);
              try {
                const r = await fetch("/api/admin/invitation", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    password,
                    token: location.hash.slice(1),
                  }),
                });
                const data = await r.json();
                if (!r.ok) throw Error(data.error);
                history.replaceState(null, "", location.pathname);
                setDone(true);
                setFeedback("Your staff account is active.");
              } catch (e) {
                setFeedback(
                  e instanceof Error ? e.message : "Please try again.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              New password (at least 16 characters)
              <input
                type="password"
                autoComplete="new-password"
                name="password"
                minLength={16}
                maxLength={256}
                required
              />
            </label>
            <button disabled={busy} className={s.primary}>
              Activate account
            </button>
          </form>
        )}
        <p role="status">{feedback}</p>
      </section>
    </main>
  );
}
