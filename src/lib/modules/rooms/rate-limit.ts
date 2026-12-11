interface RateBucket {
  timestamps: number[];
}

const joinAttempts = new Map<string, RateBucket>();

const WINDOW_MS = 60_000; // 1 minute
const MAX_ATTEMPTS = 10;

/**
 * Sliding-window rate limiter for room join attempts per client IP.
 */
export function checkJoinRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const bucket = joinAttempts.get(clientKey) ?? { timestamps: [] };

  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (bucket.timestamps.length >= MAX_ATTEMPTS) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((WINDOW_MS - (now - oldest)) / 1000),
    );
    joinAttempts.set(clientKey, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  joinAttempts.set(clientKey, bucket);

  // Opportunistic cleanup of stale keys
  if (joinAttempts.size > 500) {
    for (const [key, entry] of joinAttempts.entries()) {
      if (entry.timestamps.every((ts) => now - ts >= WINDOW_MS)) {
        joinAttempts.delete(key);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
