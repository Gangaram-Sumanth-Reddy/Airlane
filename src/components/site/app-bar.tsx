"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function AppBar({
  title,
  backHref,
  onBack,
}: {
  title: string;
  backHref?: string;
  onBack?: () => void;
}) {
  const backClass = "inline-flex size-11 items-center justify-center rounded-full text-foreground";

  return (
    <div className="sticky top-0 z-20 -mx-4 mb-4 flex h-14 items-center gap-1 border-b border-border bg-background/95 px-1 backdrop-blur-md lg:static lg:mx-0 lg:mb-6 lg:h-auto lg:border-0 lg:bg-transparent lg:px-0">
      {onBack ? (
        <button type="button" className={backClass} aria-label="Back" onClick={onBack}>
          <ChevronLeft aria-hidden="true" />
        </button>
      ) : backHref ? (
        <Link href={backHref} className={backClass} aria-label="Back">
          <ChevronLeft aria-hidden="true" />
        </Link>
      ) : (
        <span className="size-11 lg:hidden" />
      )}
      <h1 className="text-lg font-semibold tracking-tight lg:text-3xl">{title}</h1>
    </div>
  );
}
