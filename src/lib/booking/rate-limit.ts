type Bucket = {
  timestamps: number[];
};

const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const bucket = buckets.get(key) ?? { timestamps: [] };
  const fresh = bucket.timestamps.filter((timestamp) => now - timestamp < windowMs);
  if (fresh.length >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - fresh[0])) / 1000));
    buckets.set(key, { timestamps: fresh });
    return { ok: false, retryAfterSeconds };
  }
  fresh.push(now);
  buckets.set(key, { timestamps: fresh });
  return { ok: true };
}

export function resetRateLimits(): void {
  buckets.clear();
}

export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 80);
  }
  return (request.headers.get("x-real-ip") ?? "unknown").slice(0, 80);
}
