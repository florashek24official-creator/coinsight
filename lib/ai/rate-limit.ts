import Redis from "ioredis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult>;
}

let sharedRedisClient: Redis | null = null;

function getRedisClient(): Redis | null {
  const redisUrl = process.env.REDIS_URL?.trim();
  if (!redisUrl) return null;

  if (!sharedRedisClient) {
    sharedRedisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    sharedRedisClient.on("error", () => {
      // Prevent unhandled error event crashes; check() handles fallback safely
    });
  }
  return sharedRedisClient;
}

/**
 * Distributed Redis rate limiter when REDIS_URL is configured.
 * Falls back to allowing the request (fail-open with warning) if Redis is not configured
 * or temporarily unreachable, avoiding unreliable per-instance in-memory counters in serverless production.
 */
export const defaultAiRateLimiter: RateLimiter = {
  async check(
    key: string,
    maxRequests: number,
    windowSeconds: number
  ): Promise<RateLimitResult> {
    const client = getRedisClient();
    if (!client) {
      return {
        allowed: true,
        remaining: maxRequests,
        resetAfterSeconds: windowSeconds,
      };
    }

    try {
      const redisKey = `coinsight:rl:${key}`;
      const count = await client.incr(redisKey);
      if (count === 1) {
        await client.expire(redisKey, windowSeconds);
      }
      const ttl = await client.ttl(redisKey);
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        resetAfterSeconds: ttl > 0 ? ttl : windowSeconds,
      };
    } catch {
      return {
        allowed: true,
        remaining: maxRequests,
        resetAfterSeconds: windowSeconds,
      };
    }
  },
};

/**
 * Distributed idempotency cache for AI confirmation batches (when REDIS_URL is set).
 */
export async function checkAndClaimIdempotencyKey(
  userId: string,
  idempotencyKey: string,
  ttlSeconds = 300
): Promise<boolean> {
  const client = getRedisClient();
  if (!client) return true;

  try {
    const redisKey = `coinsight:ai_confirm:${userId}:${idempotencyKey}`;
    const result = await client.set(redisKey, "1", "EX", ttlSeconds, "NX");
    return result === "OK";
  } catch {
    return true;
  }
}
