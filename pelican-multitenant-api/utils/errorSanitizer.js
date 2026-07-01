/**
 * Error Sanitization Utility
 * 
 * Removes sensitive information from error messages and stack traces
 * Prevents exposure of database credentials, API keys, file paths, etc.
 */

/**
 * Patterns to sanitize from error messages
 */
const SENSITIVE_PATTERNS = [
  // Database connection strings
  /(?:postgres|mysql|mongodb):\/\/[^\s]+/gi,
  // API keys (common patterns)
  /(?:api[_-]?key|apikey|access[_-]?token|secret[_-]?key)\s*[:=]\s*['"]?[\w-]+['"]?/gi,
  // JWT tokens
  /eyJ[A-Za-z0-9-_=]+\.eyJ[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/g,
  // AWS credentials
  /AKIA[0-9A-Z]{16}/g,
  // File paths (Windows and Unix)
  /[A-Z]:\\[^\s]+|\.\/[^\s]+|\/[^\s]+/g,
  // Email addresses (optional - might want to keep for some errors)
  // /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  // Passwords (common patterns)
  /(?:password|pwd|passwd)\s*[:=]\s*['"]?[^'"]+['"]?/gi,
];

/**
 * Sanitize error message
 * @param {string} message - Error message to sanitize
 * @returns {string} - Sanitized error message
 */
function sanitizeMessage(message) {
  if (!message || typeof message !== 'string') {
    return 'An error occurred';
  }

  let sanitized = message;

  // Remove sensitive patterns
  SENSITIVE_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[REDACTED]');
  });

  // Remove stack traces if present
  sanitized = sanitized.split('\n')[0]; // Only keep first line

  return sanitized.trim();
}

/**
 * Sanitize error object
 * @param {Error} error - Error object to sanitize
 * @param {boolean} includeStack - Whether to include stack trace (dev only)
 * @returns {object} - Sanitized error object
 */
function sanitizeError(error, includeStack = false) {
  if (!error) {
    return { message: 'An unknown error occurred' };
  }

  const sanitized = {
    message: sanitizeMessage(error.message || error.toString()),
    name: error.name || 'Error',
  };

  // Only include stack in development
  if (includeStack && error.stack) {
    sanitized.stack = sanitizeStack(error.stack);
  }

  // Include error code if it's an AppError
  if (error.isAppError) {
    sanitized.errorCode = error.errorCode;
    sanitized.statusCode = error.statusCode;
  }

  // Include details for ValidationError
  if (error.name === 'ValidationError' && error.details) {
    sanitized.details = error.details.map(detail => sanitizeMessage(detail));
  }

  return sanitized;
}

/**
 * Sanitize stack trace
 * @param {string} stack - Stack trace string
 * @returns {string} - Sanitized stack trace
 */
function sanitizeStack(stack) {
  if (!stack || typeof stack !== 'string') {
    return '';
  }

  let sanitized = stack;

  // Remove file paths, keep only file names
  sanitized = sanitized.replace(/\([^)]+\)/g, (match) => {
    // Extract just the filename
    const filename = match.match(/\/([^\/]+):\d+:\d+/);
    return filename ? `(${filename[1]})` : match;
  });

  // Remove sensitive patterns
  SENSITIVE_PATTERNS.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[REDACTED]');
  });

  return sanitized;
}

/**
 * Sanitize request body for logging
 * @param {object} body - Request body object
 * @returns {object} - Sanitized request body
 */
function sanitizeRequestBody(body) {
  if (!body || typeof body !== 'object') {
    return {};
  }

  const sensitiveFields = ['password', 'pwd', 'passwd', 'token', 'secret', 'apiKey', 'api_key', 'accessToken', 'refreshToken'];
  const sanitized = { ...body };

  sensitiveFields.forEach(field => {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  });

  return sanitized;
}

module.exports = {
  sanitizeMessage,
  sanitizeError,
  sanitizeStack,
  sanitizeRequestBody
};
