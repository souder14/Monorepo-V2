interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

interface RateLimiterOptions {
  /** Enable periodic cleanup of expired entries (default: false for serverless compatibility) */
  enablePeriodicCleanup?: boolean;
  /** Cleanup interval in milliseconds (default: 60000 = 1 minute) */
  cleanupIntervalMs?: number;
  /** Maximum cache size before LRU eviction (default: 10000) */
  maxCacheSize?: number;
  /** Warn when cache size exceeds this threshold (default: 8000) */
  warnThreshold?: number;
  /** Enable size monitoring logs (default: false) */
  enableSizeMonitoring?: boolean;
}

/**
 * Rate Limiter Service
 * 
 * Uses in-memory storage with lazy cleanup on access.
 * 
 * MEMORY SAFETY:
 * - By default, uses lazy-only cleanup (serverless-compatible)
 * - Expired entries that are never re-accessed will accumulate
 * - For long-running processes, enable periodic cleanup or set maxCacheSize
 * - LRU eviction enforces memory bounds when maxCacheSize is reached
 * 
 * CONFIGURATION:
 * - enablePeriodicCleanup: Scans and removes expired entries on interval
 * - maxCacheSize: Enforces LRU eviction to prevent unbounded growth
 * - warnThreshold: Logs warnings when cache size exceeds threshold
 * 
 * WARNING: This cache is UNSAFE for unbounded long-running processes
 * unless configured with periodic cleanup or LRU/max-size limits.
 * 
 * NOTE: In-memory storage doesn't share state across serverless instances.
 * For production, consider Redis (e.g., @upstash/redis) for distributed rate limiting.
 */
class RateLimiter {
  private cache: Map<string, { count: number; expiresAt: number; lastAccessed: number }>;
  private cleanupTimer?: NodeJS.Timeout;
  private options: Required<RateLimiterOptions>;
  private hasLoggedCacheWarning = false;

  constructor(options: RateLimiterOptions = {}) {
    this.cache = new Map();
    this.options = {
      enablePeriodicCleanup: options.enablePeriodicCleanup ?? false,
      cleanupIntervalMs: options.cleanupIntervalMs ?? 60000,
      maxCacheSize: options.maxCacheSize ?? 10000,
      warnThreshold: options.warnThreshold ?? 8000,
      enableSizeMonitoring: options.enableSizeMonitoring ?? false,
    };

    if (this.options.enablePeriodicCleanup) {
      this.startPeriodicCleanup();
    }
  }

  /**
   * Starts periodic cleanup task that removes expired entriess
   */
  private startPeriodicCleanup(): void {
    if (this.cleanupTimer) return;

    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredEntries();
    }, this.options.cleanupIntervalMs);

    // Prevent the timer from keeping the process alive
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  /**
   * Stops periodic cleanup task
   */
  stopPeriodicCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  /**
   * Removes all expired entries from cache
   */
  private cleanupExpiredEntries(): void {
    const now = Date.now();
    let removedCount = 0;

    for (const [key, record] of this.cache.entries()) {
      if (now > record.expiresAt) {
        this.cache.delete(key);
        removedCount++;
      }
    }

    if (this.options.enableSizeMonitoring && removedCount > 0) {
      console.log(`[RateLimiter] Periodic cleanup removed ${removedCount} expired entries. Cache size: ${this.cache.size}`);
    }
  }

  /**
   * Enforces LRU eviction when cache exceeds maxCacheSize
   */
  private enforceLRUEviction(): void {
    if (this.cache.size <= this.options.maxCacheSize) return;

    // Sort entries by lastAccessed (oldest first)
    const entries = Array.from(this.cache.entries()).sort(
      (a, b) => a[1].lastAccessed - b[1].lastAccessed
    );

    // Remove oldest entries until we're under the limit
    const toRemove = this.cache.size - this.options.maxCacheSize;
    for (let i = 0; i < toRemove; i++) {
      this.cache.delete(entries[i][0]);
    }

    if (this.options.enableSizeMonitoring) {
      console.log(`[RateLimiter] LRU eviction removed ${toRemove} entries. Cache size: ${this.cache.size}`);
    }
  }

  /**
   * Monitors cache size and warns if threshold exceeded
   */
  private monitorCacheSize(): void {
    const size = this.cache.size;

    if (size >= this.options.warnThreshold) {
      if (this.options.enableSizeMonitoring && !this.hasLoggedCacheWarning) {
        console.warn(
          `[RateLimiter] Cache size (${size}) exceeds warning threshold (${this.options.warnThreshold}). ` +
          `Max size: ${this.options.maxCacheSize}. Consider enabling periodic cleanup or reducing maxCacheSize.`
        );
        this.hasLoggedCacheWarning = true;
      }
    } else if (this.hasLoggedCacheWarning) {
      // Reset flag when size falls below threshold so future breaches can warn again
      this.hasLoggedCacheWarning = false;
    }
  }

  /**
   * Returns current cache statistics
   */
  getStats(): { size: number; maxSize: number; warnThreshold: number } {
    return {
      size: this.cache.size,
      maxSize: this.options.maxCacheSize,
      warnThreshold: this.options.warnThreshold,
    };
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
      record = { count: 0, expiresAt: now + windowMs, lastAccessed: now };
    }

    // Increment and update last accessed time
    record.count++;
    record.lastAccessed = now;
    
    // Update cache
    this.cache.set(identifier, record);

    // Enforce LRU eviction if cache is too large
    this.enforceLRUEviction();

    // Monitor cache size
    this.monitorCacheSize();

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

// Default instance (serverless-compatible, lazy cleanup only)
export const rateLimiter = new RateLimiter();

// Example: Long-running process with periodic cleanup
// export const rateLimiter = new RateLimiter({
//   enablePeriodicCleanup: true,
//   cleanupIntervalMs: 60000, // 1 minute
//   maxCacheSize: 10000,
//   warnThreshold: 8000,
//   enableSizeMonitoring: true,
// });
