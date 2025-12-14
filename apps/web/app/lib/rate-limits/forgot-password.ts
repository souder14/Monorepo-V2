import type { NextApiRequest } from 'next';
import crypto from 'crypto';
import {
  RateLimiterMemory,
  RateLimiterRedis,
  RateLimiterRes,
  type IRateLimiterStoreOptions,
} from 'rate-limiter-flexible';

import { getRedisClient } from '../redis';

const DURATION_SECONDS = 60 * 60;
const IP_POINTS = 5;
const EMAIL_POINTS = 3;

const IP_PREFIX = 'rl:auth:forgot_password:ip';
const EMAIL_PREFIX = 'rl:auth:forgot_password:email';

/**
 * When true, non-RateLimiterRes errors (e.g., Redis connection failures) will block
 * the request (fail-closed). When false, such errors are logged but the request proceeds (fail-open).
 * For sensitive flows like password reset, fail-closed is recommended.
 */
const RATE_LIMIT_FAIL_CLOSED = process.env.RATE_LIMIT_FAIL_CLOSED !== 'false';

type LimiterPair = {
  ipLimiter: RateLimiterRedis | RateLimiterMemory;
  emailLimiter: RateLimiterRedis | RateLimiterMemory;
  store: 'redis' | 'memory';
};

let limiterPairPromise: Promise<LimiterPair> | undefined;
let loggedMissingRedis = false;

function isRateLimiterRes(value: unknown): value is RateLimiterRes {
  if (!value || typeof value !== 'object') return false;
  return 'msBeforeNext' in value && 'remainingPoints' in value && 'consumedPoints' in value;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function getClientIp(req: NextApiRequest): string {
  const direct =
    (req.headers['cf-connecting-ip'] as string | undefined) ||
    (req.headers['x-real-ip'] as string | undefined);

  if (direct) return direct;

  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }

  return req.socket?.remoteAddress || 'unknown';
}

async function getLimiterPair(): Promise<LimiterPair> {
  if (limiterPairPromise) return limiterPairPromise;

  const initPromise = (async () => {
    const redis = await getRedisClient();
    if (redis) {
      const base: Omit<IRateLimiterStoreOptions, 'storeClient' | 'points' | 'duration'> = {
        keyPrefix: '',
      };

      return {
        store: 'redis' as const,
        ipLimiter: new RateLimiterRedis({
          ...base,
          storeClient: redis,
          keyPrefix: IP_PREFIX,
          points: IP_POINTS,
          duration: DURATION_SECONDS,
        }),
        emailLimiter: new RateLimiterRedis({
          ...base,
          storeClient: redis,
          keyPrefix: EMAIL_PREFIX,
          points: EMAIL_POINTS,
          duration: DURATION_SECONDS,
        }),
      };
    }

    if (!loggedMissingRedis) {
      loggedMissingRedis = true;
      console.warn(
        'Forgot-password rate limiting is using in-memory storage; set REDIS_URL for cross-instance limits.'
      );
    }

    return {
      store: 'memory' as const,
      ipLimiter: new RateLimiterMemory({ keyPrefix: IP_PREFIX, points: IP_POINTS, duration: DURATION_SECONDS }),
      emailLimiter: new RateLimiterMemory({
        keyPrefix: EMAIL_PREFIX,
        points: EMAIL_POINTS,
        duration: DURATION_SECONDS,
      }),
    };
  })();

  // Only assign to memo after successful creation to allow retry on failure
  try {
    const result = await initPromise;
    limiterPairPromise = Promise.resolve(result);
    return result;
  } catch (error) {
    // Reset memo so subsequent calls can retry
    limiterPairPromise = undefined;
    console.error('Failed to initialize rate limiters, will retry on next request:', {
      errorType: error instanceof Error ? error.constructor.name : typeof error,
      message: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}

export type ForgotPasswordRateLimitResult =
  | { allowed: true }
  | {
      allowed: false;
      store: 'redis' | 'memory';
      blockedBy: Array<'ip' | 'email' | 'error'>;
      ip: string;
      emailHash: string;
      msBeforeNext?: number;
    };

/**
 * Non-destructive check of remaining points for a limiter key.
 * Returns the RateLimiterRes if available, or null if no record exists (meaning full quota available).
 */
async function peekLimiter(
  limiter: RateLimiterRedis | RateLimiterMemory,
  key: string,
  maxPoints: number
): Promise<{ allowed: boolean; res: RateLimiterRes | null }> {
  try {
    const res = await limiter.get(key);
    if (!res) {
      // No record means full quota available
      return { allowed: true, res: null };
    }
    // Check if there are remaining points
    const remaining = maxPoints - res.consumedPoints;
    return { allowed: remaining > 0, res };
  } catch (error) {
    // Re-throw to let caller handle based on fail-open/fail-closed config
    throw error;
  }
}

export async function enforceForgotPasswordRateLimit(
  req: NextApiRequest,
  email: string
): Promise<ForgotPasswordRateLimitResult> {
  const { ipLimiter, emailLimiter, store } = await getLimiterPair();

  const ip = getClientIp(req);
  const normalizedEmail = normalizeEmail(email);
  const emailHash = sha256Hex(normalizedEmail);

  // Phase 1: Non-destructive check - peek at both limiters without consuming
  const [ipPeekResult, emailPeekResult] = await Promise.allSettled([
    peekLimiter(ipLimiter, ip, IP_POINTS),
    peekLimiter(emailLimiter, normalizedEmail, EMAIL_POINTS),
  ]);

  const blockedBy: Array<'ip' | 'email' | 'error'> = [];
  const limiterRes: RateLimiterRes[] = [];
  let hasNonRateLimitError = false;

  // Check IP peek result
  if (ipPeekResult.status === 'rejected') {
    hasNonRateLimitError = true;
    console.error('Forgot-password IP rate limit peek failed:', {
      errorType: ipPeekResult.reason instanceof Error ? ipPeekResult.reason.constructor.name : typeof ipPeekResult.reason,
      message: ipPeekResult.reason instanceof Error ? ipPeekResult.reason.message : 'Unknown error',
      ip,
    });
  } else if (!ipPeekResult.value.allowed) {
    blockedBy.push('ip');
    if (ipPeekResult.value.res) {
      limiterRes.push(ipPeekResult.value.res);
    }
  }

  // Check email peek result
  if (emailPeekResult.status === 'rejected') {
    hasNonRateLimitError = true;
    console.error('Forgot-password email rate limit peek failed:', {
      errorType: emailPeekResult.reason instanceof Error ? emailPeekResult.reason.constructor.name : typeof emailPeekResult.reason,
      message: emailPeekResult.reason instanceof Error ? emailPeekResult.reason.message : 'Unknown error',
      emailHash,
    });
  } else if (!emailPeekResult.value.allowed) {
    blockedBy.push('email');
    if (emailPeekResult.value.res) {
      limiterRes.push(emailPeekResult.value.res);
    }
  }

  // Handle non-RateLimiterRes errors based on fail-open/fail-closed config
  if (hasNonRateLimitError) {
    if (RATE_LIMIT_FAIL_CLOSED) {
      blockedBy.push('error');
      console.warn('auth.forgot_password.rate_limit_error_blocked', {
        emailHash,
        ip,
        store,
        failClosed: true,
      });
      return {
        allowed: false,
        blockedBy,
        emailHash,
        ip,
        msBeforeNext: undefined,
        store,
      };
    }
    // Fail-open: log but continue (errors already logged above)
    console.warn('auth.forgot_password.rate_limit_error_allowed', {
      emailHash,
      ip,
      store,
      failClosed: false,
    });
  }

  // If blocked by rate limits (not errors), return blocked
  if (blockedBy.length > 0 && !blockedBy.every((b) => b === 'error')) {
    const msBeforeNext = limiterRes.length > 0 ? Math.max(...limiterRes.map((r) => r.msBeforeNext)) : undefined;

    console.warn('auth.forgot_password.rate_limited', {
      blockedBy,
      emailHash,
      ip,
      msBeforeNext,
      store,
    });

    return {
      allowed: false,
      blockedBy,
      emailHash,
      ip,
      msBeforeNext,
      store,
    };
  }

  // Phase 2: Both checks passed - now consume from both atomically
  // Use Promise.allSettled to attempt both, then handle any failures
  const [ipConsumeResult, emailConsumeResult] = await Promise.allSettled([
    ipLimiter.consume(ip),
    emailLimiter.consume(normalizedEmail),
  ]);

  // Check for race condition: if either consume failed due to rate limit,
  // we need to handle it (another request may have consumed in between peek and consume)
  const consumeBlockedBy: Array<'ip' | 'email' | 'error'> = [];
  const consumeLimiterRes: RateLimiterRes[] = [];
  let consumeHasNonRateLimitError = false;

  if (ipConsumeResult.status === 'rejected') {
    if (isRateLimiterRes(ipConsumeResult.reason)) {
      consumeLimiterRes.push(ipConsumeResult.reason);
      consumeBlockedBy.push('ip');
    } else {
      consumeHasNonRateLimitError = true;
      console.error('Forgot-password IP rate limit consume failed:', {
        errorType: ipConsumeResult.reason instanceof Error ? ipConsumeResult.reason.constructor.name : typeof ipConsumeResult.reason,
        message: ipConsumeResult.reason instanceof Error ? ipConsumeResult.reason.message : 'Unknown error',
        ip,
      });
    }
  }

  if (emailConsumeResult.status === 'rejected') {
    if (isRateLimiterRes(emailConsumeResult.reason)) {
      consumeLimiterRes.push(emailConsumeResult.reason);
      consumeBlockedBy.push('email');
    } else {
      consumeHasNonRateLimitError = true;
      console.error('Forgot-password email rate limit consume failed:', {
        errorType: emailConsumeResult.reason instanceof Error ? emailConsumeResult.reason.constructor.name : typeof emailConsumeResult.reason,
        message: emailConsumeResult.reason instanceof Error ? emailConsumeResult.reason.message : 'Unknown error',
        emailHash,
      });
    }
  }

  // Handle consume-phase errors
  if (consumeHasNonRateLimitError && RATE_LIMIT_FAIL_CLOSED) {
    consumeBlockedBy.push('error');
    console.warn('auth.forgot_password.rate_limit_consume_error_blocked', {
      emailHash,
      ip,
      store,
      failClosed: true,
    });
    return {
      allowed: false,
      blockedBy: consumeBlockedBy,
      emailHash,
      ip,
      msBeforeNext: undefined,
      store,
    };
  }

  // If blocked during consume (race condition), return blocked
  if (consumeBlockedBy.length > 0 && !consumeBlockedBy.every((b) => b === 'error')) {
    const msBeforeNext = consumeLimiterRes.length > 0 ? Math.max(...consumeLimiterRes.map((r) => r.msBeforeNext)) : undefined;

    console.warn('auth.forgot_password.rate_limited_on_consume', {
      blockedBy: consumeBlockedBy,
      emailHash,
      ip,
      msBeforeNext,
      store,
    });

    return {
      allowed: false,
      blockedBy: consumeBlockedBy,
      emailHash,
      ip,
      msBeforeNext,
      store,
    };
  }

  return { allowed: true };
}
