/**
 * Rate Limiting Configuration
 * 
 * Implements multiple rate limiters for different endpoint types:
 * - Strict: Authentication endpoints (login, signup, password reset)
 * - Moderate: OTP verification/resend endpoints
 * - Authenticated: Protected routes (uses user ID when available)
 * - General: Public/unauthenticated endpoints
 * 
 * Features:
 * - IP-based rate limiting
 * - Progressive delays for repeated violations
 * - Logging of rate limit violations
 * - Environment-based configuration
 */

const rateLimit = require('express-rate-limit');
const logger = require('../logger/api.logger');
const { redactUrlForLog } = require('../helpers/log-redact.helper');

// Check if rate limiting is enabled (default: true)
const RATE_LIMIT_ENABLED = process.env.RATE_LIMIT_ENABLED !== 'false';

// Rate limit configuration from environment variables
const AUTH_MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_AUTH_MAX || '5', 10);
// Tenant admin auth endpoints: block credential stuffing with fixed window
const AUTH_WINDOW_MS = parseInt(process.env.RATE_LIMIT_AUTH_WINDOW || '1800000', 10); // 30 minutes default
const MODERATE_MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MODERATE_MAX || '10', 10);
const MODERATE_WINDOW_MS = parseInt(process.env.RATE_LIMIT_MODERATE_WINDOW || '900000', 10); // 15 minutes default
const AUTHENTICATED_MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_AUTHENTICATED_MAX || '100', 10);
const AUTHENTICATED_WINDOW_MS = parseInt(process.env.RATE_LIMIT_AUTHENTICATED_WINDOW || '900000', 10); // 15 minutes default
const GENERAL_MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_GENERAL_MAX || '200', 10);
const GENERAL_WINDOW_MS = parseInt(process.env.RATE_LIMIT_GENERAL_WINDOW || '900000', 10); // 15 minutes default

// Public quote/visit "respond" endpoints are state-changing. Keep limits low.
const PUBLIC_RESPOND_UUID_MAX_REQUESTS = parseInt(
  process.env.RATE_LIMIT_PUBLIC_RESPOND_UUID_MAX || '5',
  10
);
const PUBLIC_RESPOND_UUID_WINDOW_MS = parseInt(
  process.env.RATE_LIMIT_PUBLIC_RESPOND_UUID_WINDOW || '3600000', // 1 hour default
  10
);

// Track violations per IP for progressive delays
const violationTracker = new Map();

/**
 * Get client IP address from request.
 *
 * Use Express `req.ip` so proxy handling follows centralized `trust proxy`
 * configuration and avoids trusting spoofable client headers directly.
 */
function getClientIP(req) {
  return (
    req.ip ||
    req.connection?.remoteAddress ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

/**
 * Calculate progressive delay based on violation count
 * @param {string} ip - Client IP address
 * @param {number} baseDelay - Base delay in milliseconds
 * @returns {number} - Delay in milliseconds
 */
function getProgressiveDelay(ip, baseDelay = 30000) {
  const violations = violationTracker.get(ip) || 0;
  
  if (violations >= 5) {
    return baseDelay * 3; // 90 seconds after 5 violations
  } else if (violations >= 3) {
    return baseDelay * 2; // 60 seconds after 3 violations
  } else if (violations >= 1) {
    return baseDelay; // 30 seconds after 1 violation
  }
  
  return 0; // No delay for first violation
}

/**
 * Increment violation count for an IP
 */
function incrementViolation(ip) {
  const current = violationTracker.get(ip) || 0;
  violationTracker.set(ip, current + 1);
  
  // Reset violation count after 1 hour
  setTimeout(() => {
    const count = violationTracker.get(ip) || 0;
    if (count > 0) {
      violationTracker.set(ip, Math.max(0, count - 1));
    }
  }, 3600000); // 1 hour
}

/**
 * Standard rate limit handler with logging
 */
function createRateLimitHandler(limiterType, windowMs, maxRequests, { progressiveDelay = true } = {}) {
  return (req, res) => {
    const ip = getClientIP(req);
    const endpoint = redactUrlForLog(req.originalUrl || req.url || '');
    const userId = req.user?.id || req.user?.userId || null;

    if (progressiveDelay) {
      incrementViolation(ip);
    }
    const delay = progressiveDelay ? getProgressiveDelay(ip) : null;

    logger.error(`[Rate Limit] ${limiterType} - IP: ${ip}, Endpoint: ${endpoint}, User ID: ${userId || 'N/A'}, Violations: ${violationTracker.get(ip) || 0}`);

    // If we disable progressive delays, always report the full block window.
    const retryAfter = progressiveDelay
      ? Math.ceil((delay || windowMs) / 1000)
      : Math.ceil(windowMs / 1000);
    
    res.status(429).json({
      success: false,
      message: 'Too many requests, please try again later',
      retryAfter: retryAfter,
      limit: maxRequests,
      remaining: 0,
      error: 'RATE_LIMIT_EXCEEDED'
    });
  };
}

/**
 * Strict rate limiter for authentication endpoints
 * - Login, signup, password reset
 * - 5 requests per 15 minutes per IP
 */
const strictAuthLimiter = rateLimit({
  windowMs: AUTH_WINDOW_MS,
  max: AUTH_MAX_REQUESTS,
  message: 'Too many authentication attempts, please try again later',
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  skip: (req) => !RATE_LIMIT_ENABLED,
  keyGenerator: (req) => {
    // Rate-limit by IP + email when available to reduce cross-user blocking.
    const ip = getClientIP(req);
    const email = req.body?.email;
    if (email && typeof email === 'string') {
      return `ip:${ip}:email:${email.toLowerCase()}`;
    }
    return ip;
  },
  // For auth endpoints we want deterministic blocking behavior: 5 hits per 30 minutes.
  handler: createRateLimitHandler('STRICT_AUTH', AUTH_WINDOW_MS, AUTH_MAX_REQUESTS, { progressiveDelay: false }),
  skipSuccessfulRequests: false, // Count all requests, not just failed ones
});

/**
 * Moderate rate limiter for OTP verification/resend endpoints
 * - 10 requests per 15 minutes per IP
 */
const moderateAuthLimiter = rateLimit({
  windowMs: MODERATE_WINDOW_MS,
  max: MODERATE_MAX_REQUESTS,
  message: 'Too many OTP requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => !RATE_LIMIT_ENABLED,
  keyGenerator: (req) => {
    return getClientIP(req);
  },
  handler: createRateLimitHandler('MODERATE_AUTH', MODERATE_WINDOW_MS, MODERATE_MAX_REQUESTS),
  skipSuccessfulRequests: false,
});

/**
 * Rate limiter for authenticated endpoints
 * - Uses user ID when available, falls back to IP
 * - 100 requests per 15 minutes
 */
const authenticatedLimiter = rateLimit({
  windowMs: AUTHENTICATED_WINDOW_MS,
  max: AUTHENTICATED_MAX_REQUESTS,
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => !RATE_LIMIT_ENABLED,
  keyGenerator: (req) => {
    // Use user ID if authenticated, otherwise use IP
    const userId = req.user?.id || req.user?.userId;
    return userId ? `user:${userId}` : getClientIP(req);
  },
  handler: createRateLimitHandler('AUTHENTICATED', AUTHENTICATED_WINDOW_MS, AUTHENTICATED_MAX_REQUESTS),
  skipSuccessfulRequests: false,
});

/**
 * General rate limiter for public/unauthenticated endpoints
 * - 200 requests per 15 minutes per IP
 */
const generalLimiter = rateLimit({
  windowMs: GENERAL_WINDOW_MS,
  max: GENERAL_MAX_REQUESTS,
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => !RATE_LIMIT_ENABLED,
  keyGenerator: (req) => {
    return getClientIP(req);
  },
  handler: createRateLimitHandler('GENERAL', GENERAL_WINDOW_MS, GENERAL_MAX_REQUESTS),
  skipSuccessfulRequests: false,
});

/**
 * Rate limiter for public, state-changing "respond" endpoints.
 * - Rate limited per UUID parameter (quote/visit uuid)
 * - Intentionally low to prevent UUID-guessing spam
 */
const publicRespondUuidLimiter = rateLimit({
  windowMs: PUBLIC_RESPOND_UUID_WINDOW_MS,
  max: PUBLIC_RESPOND_UUID_MAX_REQUESTS,
  message: 'Too many requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => !RATE_LIMIT_ENABLED,
  keyGenerator: (req) => {
    const uuid = req.params?.uuid;
    return uuid ? `uuid:${uuid}` : 'uuid:unknown';
  },
  handler: createRateLimitHandler(
    'PUBLIC_RESPOND_UUID',
    PUBLIC_RESPOND_UUID_WINDOW_MS,
    PUBLIC_RESPOND_UUID_MAX_REQUESTS
  ),
  skipSuccessfulRequests: false,
});

/**
 * Reset violation count for an IP (useful for testing or manual reset)
 */
function resetViolationCount(ip) {
  violationTracker.delete(ip);
}

/**
 * Get violation count for an IP (for monitoring/debugging)
 */
function getViolationCount(ip) {
  return violationTracker.get(ip) || 0;
}

module.exports = {
  strictAuthLimiter,
  moderateAuthLimiter,
  authenticatedLimiter,
  generalLimiter,
  publicRespondUuidLimiter,
  RATE_LIMIT_ENABLED,
  resetViolationCount,
  getViolationCount,
  getClientIP
};
