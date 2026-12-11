import { createHash } from "node:crypto";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
let warnedAboutLocalLimit = false;

export function createMemoryRateLimiter({
  limit = RATE_LIMIT_MAX_REQUESTS,
  windowMs = RATE_LIMIT_WINDOW_MS,
  now = () => Date.now(),
} = {}) {
  const store = new Map();

  return (key) => {
    const time = now();
    let entry = store.get(key);
    if (!entry || entry.resetAt <= time) {
      entry = { count: 0, resetAt: time + windowMs };
    }

    entry.count += 1;
    store.set(key, entry);

    if (store.size > 10_000) {
      for (const [storedKey, value] of store) {
        if (value.resetAt <= time) store.delete(storedKey);
      }
    }

    return {
      limited: entry.count > limit,
      retryAfter: Math.max(1, Math.ceil((entry.resetAt - time) / 1000)),
    };
  };
}

const checkMemoryLimit = createMemoryRateLimiter();

export async function checkRateLimit(key) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (Boolean(redisUrl) !== Boolean(redisToken)) {
    throw new Error("Both Upstash Redis REST environment variables must be configured.");
  }

  if (!redisUrl) {
    if (process.env.NODE_ENV === "production" && !warnedAboutLocalLimit) {
      console.warn(
        JSON.stringify({
          level: "warn",
          event: "rate_limit.local_store",
          message: "Configure Upstash Redis for rate limits shared across server instances.",
        }),
      );
      warnedAboutLocalLimit = true;
    }
    return checkMemoryLimit(key);
  }

  const hashedKey = createHash("sha256").update(key).digest("hex");
  const script =
    "local count=redis.call('INCR',KEYS[1]); " +
    "if count == 1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]); end; " +
    "return {count,redis.call('PTTL',KEYS[1])}";
  const response = await fetch(redisUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${redisToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["EVAL", script, "1", `screenshot-rate:${hashedKey}`, RATE_LIMIT_WINDOW_MS]),
    signal: AbortSignal.timeout(2_000),
  });

  if (!response.ok) {
    throw new Error(`Upstash rate-limit request failed with status ${response.status}.`);
  }

  const payload = await response.json();
  if (payload.error || !Array.isArray(payload.result) || payload.result.length !== 2) {
    throw new Error(payload.error || "Upstash returned an invalid rate-limit response.");
  }

  const [count, ttl] = payload.result.map(Number);
  if (!Number.isFinite(count) || !Number.isFinite(ttl)) {
    throw new Error("Upstash returned non-numeric rate-limit values.");
  }

  return {
    limited: count > RATE_LIMIT_MAX_REQUESTS,
    retryAfter: Math.max(1, Math.ceil(ttl / 1000)),
  };
}
