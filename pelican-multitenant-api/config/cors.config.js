/**
 * CORS Configuration
 *
 * Configures Cross-Origin Resource Sharing (CORS) with environment-based origin whitelist
 * Supports multiple environments: local, development, staging, production
 */

const cors = require('cors');
const logger = require('../logger/api.logger');

/**
 * Get allowed origins based on environment
 * @returns {string[]|Function} Array of allowed origins or function for dynamic origin checking
 */
function getAllowedOrigins() {
  const nodeEnv = process.env.NODE_ENV || 'local';

  // Parse ALLOWED_ORIGINS from environment variable (comma-separated)
  // Format: "https://app1.com,https://app2.com,http://localhost:3000"
  const allowedOriginsEnv = process.env.ALLOWED_ORIGINS;

  // Default origins based on environment
  const defaultOrigins = {
    local: [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001'
    ],
    development: [
      process.env.FRONTEND_URL || 'https://dev.example.com',
      'http://localhost:3000',
      'http://localhost:3001'
    ],
    staging: [
      process.env.FRONTEND_URL || 'https://staging.example.com'
    ],
    production: [
      process.env.FRONTEND_URL || 'https://app.example.com'
    ]
  };

  // If ALLOWED_ORIGINS is set, use it (overrides defaults)
  if (allowedOriginsEnv) {
    const origins = allowedOriginsEnv
      .split(',')
      .map(origin => origin.trim())
      .filter(origin => origin.length > 0);

    if (origins.length > 0) {
      return origins;
    }
  }

  // Fallback to environment-specific defaults
  const origins = defaultOrigins[nodeEnv] || defaultOrigins.local;

  // Add FRONTEND_URL if it's not already in the list
  if (process.env.FRONTEND_URL && !origins.includes(process.env.FRONTEND_URL)) {
    origins.push(process.env.FRONTEND_URL);
  }

  return origins;
}

/**
 * CORS origin validation function
 * Checks if the request origin is in the allowed list
 */
function originValidator(origin, callback) {
  const allowedOrigins = getAllowedOrigins();

  // Requests with no Origin header should not be treated as "allowed origin".
  // Returning false keeps non-browser clients working (CORS is browser-enforced),
  // but prevents sending permissive CORS headers that could confuse security scanning.
  if (!origin) {
    return callback(null, false);
  }

  // If allowedOrigins is a function (for dynamic checking), use it
  if (typeof allowedOrigins === 'function') {
    return allowedOrigins(origin, callback);
  }

  // Check if origin is in allowed list
  if (allowedOrigins.includes(origin)) {
    return callback(null, true);
  }

  // Log blocked origin for security monitoring
  logger.warn(`[CORS] Blocked request from origin: ${origin}`);

  // Reject origin
  return callback(new Error('Not allowed by CORS'));
}

/**
 * CORS configuration options
 */
const corsOptions = {
  origin: originValidator,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH', 'HEAD'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-csrf-token',
    'x-client-type',
    'X-Client-Type',
    'X-CSRF-Token',
    'X-Requested-With',
    'Accept',
    'Origin'
  ],
  exposedHeaders: [
    'Content-Disposition',
    'X-Total-Count',
    'X-Page',
    'X-Per-Page'
  ],
  credentials: process.env.CORS_CREDENTIALS === 'true', // Allow cookies/credentials
  maxAge: process.env.CORS_MAX_AGE ? parseInt(process.env.CORS_MAX_AGE, 10) : 86400, // 24 hours default
  preflightContinue: false,
  optionsSuccessStatus: 204
};

/**
 * Get CORS middleware
 */
function getCorsMiddleware() {
  return cors(corsOptions);
}

/**
 * Get allowed origins list (for documentation/debugging)
 */
function getAllowedOriginsList() {
  return getAllowedOrigins();
}

/**
 * Get allowed origin for response header
 * Returns the request origin if it's allowed, or null
 * @param {string} requestOrigin - The origin from the request
 * @returns {string|null} Allowed origin or null
 */
function getAllowedOriginHeader(requestOrigin) {
  if (!requestOrigin) {
    return null;
  }

  const allowedOrigins = getAllowedOrigins();

  if (typeof allowedOrigins === 'function') {
    // If it's a function, we can't easily check here
    // Return null and let CORS middleware handle it
    return null;
  }

  if (allowedOrigins.includes(requestOrigin)) {
    return requestOrigin;
  }

  return null;
}

/**
 * Set CORS headers manually (for cases where CORS middleware doesn't apply)
 * @param {object} res - Express response object
 * @param {string} requestOrigin - Origin from request headers
 */
function setCorsHeaders(res, requestOrigin) {
  const allowedOrigin = getAllowedOriginHeader(requestOrigin);

  if (allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Credentials', process.env.CORS_CREDENTIALS === 'true' ? 'true' : 'false');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH, HEAD');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-csrf-token, x-client-type, X-Client-Type, X-CSRF-Token, X-Requested-With, Accept, Origin');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length, Content-Type, X-Total-Count, X-Page, X-Per-Page');
  res.setHeader('Access-Control-Max-Age', process.env.CORS_MAX_AGE || '86400');
}

module.exports = {
  corsOptions,
  getCorsMiddleware,
  getAllowedOriginsList,
  originValidator,
  getAllowedOriginHeader,
  setCorsHeaders
};
