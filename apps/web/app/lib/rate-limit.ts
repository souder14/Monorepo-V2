interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

/**
 * Rate Limiter Service
 * 
 * Uses in-memory storage with lazy cleanup on access.
 * Serverless-compatible: no background intervals or timers.
 * 
 * NOTE: In-memory storage doesn't share state across serverless instances.
 * For production, consider Redis (e.g., @upstash/redis) for distributed rate limiting.
 */
class RateLimiter {
  private cache: Map<string, { count: number; expiresAt: number }>;

  constructor() {
    this.cache = new Map();
  }

  /**
   * Clears all entries. Useful for testing.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Check if a request is allowed
   * @param identifier Unique identifier (e.g., IP address or IP + Token)
   * @param limit Max number of requests allowed
   * @param windowMs Time window in milliseconds
   */
  async check(identifier: string, limit: number, windowMs: number): Promise<RateLimitResult> {
    const now = Date.now();
    
    // Lazy cleanup for the specific key being checked
    if (this.cache.has(identifier)) {
      const record = this.cache.get(identifier)!;
      if (now > record.expiresAt) {
        this.cache.delete(identifier);
      }
    }

    let record = this.cache.get(identifier);

    if (!record) {
      record = { count: 0, expiresAt: now + windowMs };
    }

    // Increment
    record.count++;
    
    // Update cache
    this.cache.set(identifier, record);

    const remaining = Math.max(0, limit - record.count);
    const success = record.count <= limit;

    return {
      success,
      limit,
      remaining,
      reset: record.expiresAt
    };
  }
}

export const rateLimiter = new RateLimiter();
