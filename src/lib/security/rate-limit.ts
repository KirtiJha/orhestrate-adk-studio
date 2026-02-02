/**
 * Rate Limiting Middleware for Next.js API Routes
 * 
 * Usage in API route:
 * import { withRateLimit } from '@/lib/security/rate-limit';
 * export const POST = withRateLimit(handler, { maxRequests: 10, windowMs: 60000 });
 */

import { NextRequest, NextResponse } from 'next/server';

interface RateLimitOptions {
  maxRequests?: number;  // Max requests per window
  windowMs?: number;     // Time window in milliseconds
  message?: string;      // Error message when rate limited
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory store (use Redis in production for distributed systems)
const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup interval to prevent memory leaks
let cleanupInterval: NodeJS.Timeout | null = null;

function startCleanup() {
  if (cleanupInterval) return;
  
  cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitStore.entries()) {
      if (entry.resetTime < now) {
        rateLimitStore.delete(key);
      }
    }
  }, 60000); // Cleanup every minute
}

/**
 * Get identifier for rate limiting from request
 */
function getIdentifier(request: NextRequest): string {
  // Try to get IP from various headers
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const cfIp = request.headers.get('cf-connecting-ip'); // Cloudflare
  
  const ip = forwarded?.split(',')[0]?.trim() || realIp || cfIp || 'anonymous';
  
  // Include path for more granular limiting
  const pathname = request.nextUrl.pathname;
  
  return `${ip}:${pathname}`;
}

/**
 * Check rate limit for an identifier
 */
function checkLimit(
  identifier: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(identifier);
  
  // No entry or expired
  if (!entry || entry.resetTime < now) {
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    });
    return { allowed: true, remaining: maxRequests - 1, resetIn: windowMs };
  }
  
  // Check if exceeded
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetIn: entry.resetTime - now,
    };
  }
  
  // Increment
  entry.count++;
  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetIn: entry.resetTime - now,
  };
}

/**
 * Rate limiting wrapper for route handlers
 */
export function withRateLimit(
  handler: (request: NextRequest, context?: unknown) => Promise<NextResponse>,
  options: RateLimitOptions = {}
) {
  const {
    maxRequests = 100,
    windowMs = 60000, // 1 minute default
    message = 'Too many requests, please try again later',
  } = options;
  
  // Start cleanup process
  startCleanup();
  
  return async (request: NextRequest, context?: unknown): Promise<NextResponse> => {
    const identifier = getIdentifier(request);
    const { allowed, remaining, resetIn } = checkLimit(identifier, maxRequests, windowMs);
    
    // Add rate limit headers to response
    const addRateLimitHeaders = (response: NextResponse) => {
      response.headers.set('X-RateLimit-Limit', maxRequests.toString());
      response.headers.set('X-RateLimit-Remaining', remaining.toString());
      response.headers.set('X-RateLimit-Reset', Math.ceil(resetIn / 1000).toString());
      return response;
    };
    
    if (!allowed) {
      const response = NextResponse.json(
        { 
          success: false, 
          error: message,
          retryAfter: Math.ceil(resetIn / 1000),
        },
        { status: 429 }
      );
      response.headers.set('Retry-After', Math.ceil(resetIn / 1000).toString());
      return addRateLimitHeaders(response);
    }
    
    // Call the actual handler
    const response = await handler(request, context);
    return addRateLimitHeaders(response);
  };
}

/**
 * Stricter rate limit for sensitive operations
 */
export const strictRateLimit: RateLimitOptions = {
  maxRequests: 10,
  windowMs: 60000, // 10 requests per minute
  message: 'Rate limit exceeded for sensitive operation',
};

/**
 * Standard rate limit for general API calls
 */
export const standardRateLimit: RateLimitOptions = {
  maxRequests: 100,
  windowMs: 60000, // 100 requests per minute
};

/**
 * Lenient rate limit for read-only operations
 */
export const lenientRateLimit: RateLimitOptions = {
  maxRequests: 300,
  windowMs: 60000, // 300 requests per minute
};
