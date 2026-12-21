import Link from "next/link";

import { site } from "@/lib/site";

const links = [
  ["Airport transfers", "/airport-transfers"],
  ["Corporate", "/corporate"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
  ["Cancellation", "/cancellation"],
] as const;

export function Footer() {
  return (
    <footer className="hidden border-t border-border bg-white lg:block">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-8 py-4 text-sm text-muted-foreground">
        <p>
          © {site.copyrightYear} {site.name}. {site.city}.
        </p>
        <div className="flex flex-wrap gap-x-4">
          {links.map(([label, href]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-foreground">
              {label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
