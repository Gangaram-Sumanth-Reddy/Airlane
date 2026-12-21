import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-24">
      <p className="type-eyebrow">404</p>
      <h1 className="type-page mt-3">This page is not on the site.</h1>
      <p className="mt-4 text-muted-foreground">The address may be mistyped. You can go home or request a cab.</p>
      <div className="mt-6 flex gap-4 text-sm font-medium">
        <Link href="/" className="text-foreground underline underline-offset-4">
          Home
        </Link>
        <Link href="/book" className="text-foreground underline underline-offset-4">
          Book a Cab
        </Link>
      </div>
    </div>
  );
}
