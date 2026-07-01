const AppError = require('./AppError');

/**
 * Unauthorized Error
 * Used for authentication failures
 * Status: 401
 */
class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED', true);
    this.name = 'UnauthorizedError';
  }
}

module.exports = UnauthorizedError;
