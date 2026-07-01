const AppError = require('./AppError');

/**
 * Forbidden Error
 * Used for authorization failures (user authenticated but lacks permission)
 * Status: 403
 */
class ForbiddenError extends AppError {
  constructor(message = 'Access forbidden') {
    super(message, 403, 'FORBIDDEN', true);
    this.name = 'ForbiddenError';
  }
}

module.exports = ForbiddenError;
