"use client";

import Link from "next/link";
import type { ReactNode } from "react";

let lastOpened = "";
export function closeToList(href: string) {
  const openedFromList = lastOpened === href;
  lastOpened = "";
  return openedFromList;
}

export function BookingRowLink({ href, children, ...props }: {
  href: string; children: ReactNode; id?: string; className?: string; "aria-label"?: string;
}) {
  return <Link {...props} href={href} scroll={false} prefetch={false} onNavigate={() => { lastOpened = href; }}>{children}</Link>;
}
