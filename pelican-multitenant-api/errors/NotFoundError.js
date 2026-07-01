const AppError = require('./AppError');

/**
 * Not Found Error
 * Used when a requested resource is not found
 * Status: 404
 */
class NotFoundError extends AppError {
  constructor(message = 'Resource not found', resource = null) {
    super(message, 404, 'NOT_FOUND', true);
    this.resource = resource;
    this.name = 'NotFoundError';
  }
}

module.exports = NotFoundError;
