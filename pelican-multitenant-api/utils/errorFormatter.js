/**
 * Error Response Formatter
 * 
 * Standardizes error response format for API consumers
 * Ensures consistent error structure across all endpoints
 */

const { sanitizeError } = require('./errorSanitizer');

/**
 * Format error response for client
 * @param {Error} error - Error object
 * @param {boolean} isDevelopment - Whether in development mode
 * @returns {object} - Formatted error response
 */
function formatErrorResponse(error, isDevelopment = false) {
  // Default error structure
  const response = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      statusCode: 500
    }
  };

  // Handle AppError instances
  if (error.isAppError) {
    response.error = {
      code: error.errorCode || 'INTERNAL_ERROR',
      message: error.message || 'An error occurred',
      statusCode: error.statusCode || 500
    };

    // Include details for ValidationError
    if (error.name === 'ValidationError' && error.details && error.details.length > 0) {
      response.error.details = error.details;
    }

    // Include resource info for NotFoundError
    if (error.name === 'NotFoundError' && error.resource) {
      response.error.resource = error.resource;
    }

    // Include field info for ConflictError
    if (error.name === 'ConflictError' && error.field) {
      response.error.field = error.field;
    }
  } else {
    // Handle standard Error objects
    const sanitized = sanitizeError(error, false);
    
    response.error = {
      code: error.errorCode || sanitized.errorCode || 'INTERNAL_ERROR',
      message: sanitized.message || 'An unexpected error occurred',
      statusCode: error.statusCode || sanitized.statusCode || 500
    };

    // In development, include error name
    if (isDevelopment) {
      response.error.name = sanitized.name || error.name;
    }
  }

  // Handle Sequelize errors
  if (error.name === 'SequelizeValidationError') {
    response.error = {
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      statusCode: 400,
      details: error.errors ? error.errors.map(e => e.message) : []
    };
  }

  if (error.name === 'SequelizeUniqueConstraintError') {
    response.error = {
      code: 'CONFLICT',
      message: 'A resource with this information already exists',
      statusCode: 409
    };
  }

  if (error.name === 'SequelizeForeignKeyConstraintError') {
    response.error = {
      code: 'VALIDATION_ERROR',
      message: 'Invalid reference to related resource',
      statusCode: 400
    };
  }

  if (error.name === 'SequelizeDatabaseError') {
    response.error = {
      code: 'DATABASE_ERROR',
      message: 'Database operation failed',
      statusCode: 500
    };
  }

  // Handle JWT errors
  if (error.name === 'JsonWebTokenError') {
    response.error = {
      code: 'UNAUTHORIZED',
      message: 'Invalid authentication token',
      statusCode: 401
    };
  }

  if (error.name === 'TokenExpiredError') {
    response.error = {
      code: 'UNAUTHORIZED',
      message: 'Authentication token has expired',
      statusCode: 401
    };
  }

  return response;
}

/**
 * Get HTTP status code from error
 * @param {Error} error - Error object
 * @returns {number} - HTTP status code
 */
function getStatusCode(error) {
  if (error.isAppError && error.statusCode) {
    return error.statusCode;
  }

  // Handle Sequelize errors
  if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeForeignKeyConstraintError') {
    return 400;
  }

  if (error.name === 'SequelizeUniqueConstraintError') {
    return 409;
  }

  // Handle JWT errors
  if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
    return 401;
  }

  // Default to 500
  return 500;
}

module.exports = {
  formatErrorResponse,
  getStatusCode
};
