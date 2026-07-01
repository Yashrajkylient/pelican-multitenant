/**
 * Centralized Error Handling Middleware
 * 
 * Handles all errors in the application
 * - Sanitizes error messages before sending to client
 * - Logs detailed errors server-side only
 * - Returns standardized error responses
 * - Handles Sequelize, JWT, and custom errors
 */

const logger = require('../logger/api.logger');
const { formatErrorResponse, getStatusCode } = require('../utils/errorFormatter');
const { sanitizeError, sanitizeRequestBody } = require('../utils/errorSanitizer');

/**
 * Get client IP address
 */
function getClientIP(req) {
  return req.ip || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress ||
         (req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : null) ||
         'unknown';
}

/**
 * Get user context from request
 */
function getUserContext(req) {
  if (req.user) {
    return {
      userId: req.user.id || req.user.userId,
      email: req.user.email,
      tenantId: req.user.tenantId || req.user.tenant_id,
      role: req.user.role
    };
  }
  return null;
}

/**
 * Format error log entry
 */
function formatErrorLog(error, req) {
  const userContext = getUserContext(req);
  const sanitizedBody = sanitizeRequestBody(req.body);
  
  return {
    error: {
      name: error.name || 'Error',
      message: error.message || 'Unknown error',
      stack: error.stack,
      errorCode: error.errorCode || error.errorCode,
      statusCode: error.statusCode || getStatusCode(error),
      isOperational: error.isOperational !== undefined ? error.isOperational : false
    },
    request: {
      method: req.method,
      url: req.originalUrl || req.url,
      path: req.path,
      query: req.query,
      params: req.params,
      body: sanitizedBody,
      headers: {
        'user-agent': req.headers['user-agent'],
        'content-type': req.headers['content-type'],
        'authorization': req.headers['authorization'] ? '[REDACTED]' : undefined
      },
      ip: getClientIP(req)
    },
    user: userContext,
    timestamp: new Date().toISOString()
  };
}

/**
 * Error handling middleware
 * Must be added AFTER all routes
 */
function errorHandler(err, req, res, next) {
  // Check if response was already sent
  if (res.headersSent) {
    return next(err);
  }

  // Determine if we're in development mode
  const isDevelopment = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'local';

  // Log detailed error server-side
  const errorLog = formatErrorLog(err, req);
  
  // Log error with appropriate level
  if (err.isOperational === false || err.statusCode >= 500) {
    // Critical/unexpected errors
    logger.error(`Error occurred: ${JSON.stringify(errorLog, null, 2)}`);
  } else {
    // Operational/expected errors (still log but with info level)
    logger.info(`Operational error: ${JSON.stringify(errorLog, null, 2)}`);
  }

  // Format error response for client
  const errorResponse = formatErrorResponse(err, isDevelopment);
  const statusCode = getStatusCode(err);

  // Send error response
  res.status(statusCode).json(errorResponse);
}

/**
 * 404 Not Found handler
 * Must be added AFTER all routes but BEFORE error handler
 */
function notFoundHandler(req, res, next) {
  const NotFoundError = require('../errors/NotFoundError');
  const notFoundError = new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`);
  const errorResponse = formatErrorResponse(notFoundError, false);
  
  res.status(404).json(errorResponse);
}

module.exports = {
  errorHandler,
  notFoundHandler
};
