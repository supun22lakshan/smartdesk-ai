const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const buckets = new Map<string, { count: number; resetAt: number }>();
export function checkInquiryRateLimit(key: string) {
 const now = Date.now();
 for (const [id, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(id);
 const current = buckets.get(key);
 if (!current || current.resetAt <= now) { buckets.set(key, { count: 1, resetAt: now + WINDOW_MS }); return { allowed: true, retryAfterSeconds: 0 }; }
 if (current.count >= MAX_REQUESTS) return { allowed: false, retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000) };
 current.count += 1; return { allowed: true, retryAfterSeconds: 0 };
}
