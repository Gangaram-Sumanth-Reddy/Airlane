"use client";

export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <main className="error-page"><div><h1>We hit a snag</h1><p>Your booking details are safe. Refresh the screen and try again.</p><button className="button primary" onClick={retry}>Try again</button><a href="/">Return home</a></div></main>;
}
