"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CarFront, Headset, Info, MapPinned } from "lucide-react";

import { cn } from "@/lib/utils";

const items = [
  {
    href: "/",
    label: "Book Ride",
    icon: CarFront,
    current: (pathname: string) => pathname === "/" || (pathname.startsWith("/book") && !pathname.startsWith("/book/status")),
  },
  {
    href: "/book/status",
    label: "Bookings",
    icon: MapPinned,
    current: (pathname: string) => pathname.startsWith("/book/status"),
  },
  {
    href: "/contact",
    label: "Support",
    icon: Headset,
    current: (pathname: string) => pathname.startsWith("/contact"),
  },
  {
    href: "/about",
    label: "Airlane",
    icon: Info,
    current: (pathname: string) => pathname.startsWith("/about"),
  },
] as const;

function isField(node: EventTarget | null) {
  return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement || node instanceof HTMLSelectElement;
}

export function BottomNav() {
  const pathname = usePathname();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    function onFocusIn(event: FocusEvent) {
      if (isField(event.target)) setKeyboardOpen(true);
    }
    function onFocusOut() {
      window.setTimeout(() => {
        if (!isField(document.activeElement)) setKeyboardOpen(false);
      }, 80);
    }
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  return (
    <nav
      aria-label="Primary"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] transition-transform lg:hidden",
        keyboardOpen && "translate-y-full",
      )}
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-4">
        {items.map((item) => {
          const active = item.current(pathname);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 px-1 text-center text-[0.65rem] leading-tight font-medium transition-colors",
                  active ? "text-brand" : "text-muted-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-5" strokeWidth={active ? 2.4 : 1.8} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
