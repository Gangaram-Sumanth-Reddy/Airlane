"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import s from "./dispatch.module.css";

export function LiveRefresh() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  useEffect(() => {
    function refresh() {
      if (!document.hidden && !document.querySelector("dialog[open]")) startTransition(() => router.refresh());
    }
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [router]);
  return <button className={s.live} title="Refresh now · updates every minute" aria-label="Refresh dispatch"
    disabled={pending} onClick={() => startTransition(() => router.refresh())}>
    {pending ? <RefreshCw size={13}/> : <i aria-hidden="true"/>}{pending ? "Refreshing" : "Live"}
  </button>;
}
