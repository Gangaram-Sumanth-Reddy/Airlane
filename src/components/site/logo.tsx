import { site } from "@/lib/site";

export function Logo() {
  return (
    <span className="inline-flex min-w-0 items-center gap-2.5">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <rect width="32" height="32" rx="8" fill="#FFBC00" />
        <path d="M7 21h18M7 15.5h11" stroke="#002A62" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M20.5 11.2 25 15.5 20.5 19.8" stroke="#002A62" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="min-w-0 leading-none">
        <span className="wordmark block truncate text-[1.35rem] text-foreground sm:text-[1.5rem]">{site.name}</span>
        <span className="type-meta mt-1 hidden text-muted-foreground uppercase sm:block">{site.city}</span>
      </span>
    </span>
  );
}
